import json
import os
import urllib.request
import urllib.parse
from flask import Flask, render_template, send_from_directory, jsonify, request, redirect, url_for, session, flash
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash

CACHE_STAZIONI = 'cache_stazioni.json'

app = Flask(__name__)

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///aegis.db'
app.secret_key = 'aeioUuoieA'
db = SQLAlchemy(app)


class Utente(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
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


with app.app_context():
    db.create_all()


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        email = request.form.get('email', '').strip()
        password = request.form.get('password', '')

        utente = Utente.query.filter_by(email=email).first()

        if utente and check_password_hash(utente.password, password):
            session['user_id'] = utente.id
            session['username'] = utente.username
            return redirect(url_for('index'))
        else:
            flash('Email o password non validi')
    return render_template('login.html')


@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('index'))


@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        nome = request.form.get('nome', '').strip()
        cognome = request.form.get('cognome', '').strip()
        email = request.form.get('email', '').strip()
        password = request.form.get('password', '')

        esistente = Utente.query.filter_by(email=email).first()
        if esistente:
            flash('Email già registrata')
            return render_template('register.html')

        nuovo = Utente(
            username=f"{nome} {cognome}".strip(),
            email=email,
            password=generate_password_hash(password)
        )
        db.session.add(nuovo)
        db.session.commit()

        session['user_id'] = nuovo.id
        session['username'] = nuovo.username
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

        stazione_id = request.args.get('stazione_id')
        Segnalazione.query.filter_by(stazione_id=stazione_id).all()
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
                'gravita': s.gravita,
                'descrizione': s.descrizione,
                'utente_id': s.utente_id,
            })

        if session.get('user_id'):
            return redirect(url_for('index'))
        elif not session.get('user_id'):
            return jsonify({'errore': 'Non autentificato'}), 401

        return jsonify(risultato), 200

    except Exception as e:
        return jsonify({"errore": str(e)}), 502


if __name__ == '__main__':
    app.run(debug=True)
