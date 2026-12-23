import json
import os
import urllib.request
import urllib.parse
from flask import (
    Flask, render_template, send_from_directory, jsonify, request,
    redirect, url_for, session, flash)
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from dotenv import load_dotenv

CACHE_STAZIONI = 'cache_stazioni.json'
load_dotenv()
app = Flask(__name__)

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///aegis.db'
app.secret_key = os.environ.get('SECRET_KEY', 'dev-default')
db = SQLAlchemy(app)


class Utente(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password = db.Column(db.String(256), nullable=False)


class Segnalazione(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    stazione_id = db.Column(db.String(80), nullable=False)
    stazione_nome = db.Column(db.String(150), nullable=False)
    categoria = db.Column(db.String(100), nullable=False)
    gravita = db.Column(db.String(20), nullable=False)
    descrizione = db.Column(db.Text)
    utente_id = db.Column(db.Integer, db.ForeignKey('utente.id'), nullable=False)


class Preferito(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    utente_id = db.Column(db.Integer, db.ForeignKey('utente.id'), nullable=False)
    stazione_id = db.Column(db.String(80), nullable=False)
    stazione_nome = db.Column(db.String(150), nullable=False)


with app.app_context():
    db.create_all()


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/area-personale')
def area_personale():
    if not session.get('user_id'):
        return redirect(url_for('login'))
    mie = (Segnalazione.query
           .filter_by(utente_id=session['user_id'])
           .order_by(Segnalazione.id.desc())
           .all())
    preferiti = (Preferito.query
                 .filter_by(utente_id=session['user_id'])
                 .order_by(Preferito.stazione_nome)
                 .all())
    return render_template('area_personale.html',
                           username=session.get('username'),
                           segnalazioni=mie,
                           preferiti=preferiti)


@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        dati = request.get_json(silent=True) or request.form
        email = str(dati.get('email', '')).strip().lower()
        password = str(dati.get('password', ''))

        utente = Utente.query.filter_by(email=email).first()

        if utente and check_password_hash(utente.password, password):
            session['user_id'] = utente.id
            session['username'] = utente.username
            if request.is_json:
                return jsonify({'ok': True, 'username': utente.username}), 200
            return redirect(url_for('conferma'))

        if request.is_json:
            return jsonify({'errore': 'Email o password non corretti'}), 401
        flash('Email o password non validi')
    return render_template('login.html')


@app.route('/logout', methods=['POST'])
def logout():
    session.clear()
    if request.is_json:
        return jsonify({'ok': True}), 200
    return redirect(url_for('index'))


@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        dati = request.get_json(silent=True) or request.form
        nome = str(dati.get('nome', '')).strip()
        cognome = str(dati.get('cognome', '')).strip()
        email = str(dati.get('email', '')).strip().lower()
        password = str(dati.get('password', ''))

        if len(password) < 8:
            if request.is_json:
                return jsonify({'errore': 'Password deve contenere almeno 8 caratteri'}), 400
            else:
                flash('Password deve contenere almeno 8 caratteri')
            return render_template('register.html')

        esistente = Utente.query.filter_by(email=email).first()
        if esistente:
            if request.is_json:
                return jsonify({'errore': 'Esiste già un account con questa email'}), 409
            flash('Email già registrata')
            return render_template('register.html')

        username = f"{nome} {cognome}".strip() or email
        nuovo = Utente(
            username=username,
            email=email,
            password=generate_password_hash(password)
        )
        db.session.add(nuovo)
        db.session.commit()

        session['user_id'] = nuovo.id
        session['username'] = nuovo.username
        if request.is_json:
            return jsonify({'ok': True, 'username': nuovo.username}), 201
        return redirect(url_for('index'))

    return render_template('register.html')


@app.route('/conferma')
def conferma():
    return render_template('conferma.html')


@app.route('/offline')
def offline():
    return render_template('offline.html')


@app.route('/manifest.json')
def manifest():
    return send_from_directory('.', 'manifest.json')


@app.route('/sw.js')
def service_worker():
    return send_from_directory('.', 'sw.js', mimetype='application/javascript')


@app.route('/api/stazioni', methods=['GET'])
def get_stazioni():
    if os.path.exists(CACHE_STAZIONI):
        with open(CACHE_STAZIONI, 'r', encoding="utf-8") as f:
            return jsonify(json.load(f))

    query = """
    [out:json][timeout:25][bbox:40.78,14.13,40.92,14.35];
    nwr["railway"="station"];
    out meta center;
    """
    url = "https://overpass-api.de/api/interpreter"
    data = urllib.parse.urlencode({"data": query}).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={'User-Agent': "Aegis-App/1.0"})

    try:
        with urllib.request.urlopen(req, timeout=25) as response:
            risultato = json.loads(response.read().decode("utf-8"))

        with open(CACHE_STAZIONI, 'w', encoding="utf-8") as f:
            json.dump(risultato, f, ensure_ascii=False)

        return jsonify(risultato)
    except Exception as e:
        return jsonify({"errore": str(e)}), 502


@app.route('/api/sessione', methods=['GET'])
def get_sessione():
    if session.get('user_id'):
        return jsonify({'autenticato': True, 'username': session.get('username')}), 200
    return jsonify({'autenticato': False}), 200


@app.route('/api/segnalazioni', methods=['GET'])
def get_segnalazioni():
    stazione_id = request.args.get('stazione_id')

    if stazione_id:
        elenco = (Segnalazione.query.filter_by(stazione_id=stazione_id).all())
    else:
        elenco = Segnalazione.query.all()

    risultato = []
    for s in elenco:
        risultato.append({
            'id': s.id,
            'stazione_id': s.stazione_id,
            'stazione_nome': s.stazione_nome,
            'categoria': s.categoria,
            'gravita': s.gravita,
            'descrizione': s.descrizione,
            'utente_id': s.utente_id,
        })

    return jsonify(risultato), 200


@app.route('/api/segnalazioni', methods=['POST'])
def crea_segnalazione():
    if not session.get('user_id'):
        return jsonify({'errore': 'Non autenticato'}), 401

    dati = request.get_json() or {}
    # strip per eliminare gli spazi superflui
    stazione_id = str(dati.get('stazione_id', '')).strip()
    stazione_nome = str(dati.get('stazione_nome', '')).strip()
    categoria = str(dati.get('categoria', '')).strip()
    gravita = str(dati.get('gravita', '')).strip()
    descrizione = str(dati.get('descrizione', '')).strip()

    if not stazione_id or not stazione_nome or not categoria or not gravita or not descrizione:
        return jsonify({'errore': 'Campi obbligatori mancanti'}), 400

    nuova = Segnalazione(
        stazione_id=stazione_id,
        stazione_nome=stazione_nome,
        categoria=categoria,
        gravita=gravita,
        descrizione=descrizione,
        utente_id=session['user_id']
    )
    db.session.add(nuova)  # aggiunge l'oggetto nuova
    db.session.commit()  # conferma transazione

    return jsonify({
        'id': nuova.id,  # ritorna l'id della segnalazione
        'messaggio': 'Segnalazione creata'
    }), 201


@app.route('/api/preferiti', methods=['GET'])
def get_preferiti():
    if not session.get('user_id'):
        return jsonify({'errore': 'Non autenticato'}), 401

    elenco = (Preferito.query
              .filter_by(utente_id=session['user_id'])
              .order_by(Preferito.stazione_nome)
              .all())

    risultato = []
    for p in elenco:
        risultato.append({
            'id': p.id,
            'stazione_id': p.stazione_id,
            'stazione_nome': p.stazione_nome,
        })
    return jsonify(risultato), 200


@app.route('/api/preferiti', methods=['POST'])
def aggiungi_preferito():
    if not session.get('user_id'):
        return jsonify({'errore': 'Non autenticato'}), 401

    dati = request.get_json() or {}
    stazione_id = str(dati.get('stazione_id', '')).strip()
    stazione_nome = str(dati.get('stazione_nome', '')).strip()

    if not stazione_id or not stazione_nome:
        return jsonify({'errore': 'Campi obbligatori mancanti'}), 400

    esistente = Preferito.query.filter_by(
        utente_id=session['user_id'], stazione_id=stazione_id).first()
    if esistente:
        return jsonify({'errore': 'Stazione già seguita'}), 409

    nuovo = Preferito(
        utente_id=session['user_id'],
        stazione_id=stazione_id,
        stazione_nome=stazione_nome
    )
    db.session.add(nuovo)
    db.session.commit()

    return jsonify({'id': nuovo.id, 'messaggio': 'Stazione seguita'}), 201


@app.route('/preferiti/<int:id>/rimuovi', methods=['POST'])
def rimuovi_preferito(id):
    if not session.get('user_id'):
        return redirect(url_for('login'))

    p = Preferito.query.filter_by(id=id, utente_id=session['user_id']).first()
    if p:
        db.session.delete(p)
        db.session.commit()
    return redirect(url_for('area_personale'))


if __name__ == '__main__':
    app.run(debug=True)
