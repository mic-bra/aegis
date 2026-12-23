const boxAccesso = document.getElementById("box-accesso");
const voceEsci = document.getElementById("voce-esci");
const bottoneEsci = document.getElementById("btn-esci");

let utenteAutenticato = false;

async function aggiornaStatoAccesso() {
    try {
        const risposta = await fetch("/api/sessione");
        const dati = await risposta.json();
        utenteAutenticato = Boolean(dati.autenticato);
    } catch (errore) {
        utenteAutenticato = false;
    }

    if (utenteAutenticato) {
        if (boxAccesso) boxAccesso.hidden = true;
        if (voceEsci) voceEsci.hidden = false;
        if (avvisoAccesso) avvisoAccesso.hidden = true;
        if (bottoneInvia) bottoneInvia.disabled = false;
    } else {
        if (boxAccesso) boxAccesso.hidden = false;
        if (voceEsci) voceEsci.hidden = true;
        if (avvisoAccesso) avvisoAccesso.hidden = false;
        if (bottoneInvia) bottoneInvia.disabled = true;
    }
}

if (bottoneEsci) {
    bottoneEsci.addEventListener("click", async function (event) {
        event.preventDefault();
        try {
            await fetch("/logout", { method: "POST" });
        } finally {
            window.location.href = "/";
        }
    });
}

const map = L.map("map").setView([40.8518, 14.2681], 13);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap contributors"
}).addTo(map);

const linkMappa = document.getElementById("link-mappa");
const linkSegnala = document.getElementById("link-segnala");
const sezioneMappa = document.getElementById("sezione-mappa");
const sezioneSegnala = document.getElementById("sezione-segnala");

const linkNotizie = document.getElementById("link-notizie");
const sezioneNotizie = document.getElementById("sezione-notizie");

linkMappa.addEventListener("click", function (event) {
    event.preventDefault();
    sezioneSegnala.hidden = true;
    sezioneNotizie.hidden = true;
    sezioneMappa.hidden = false;
    map.invalidateSize();
});

linkSegnala.addEventListener("click", function (event) {
    event.preventDefault();
    sezioneMappa.hidden = true;
    sezioneNotizie.hidden = true;
    sezioneSegnala.hidden = false;
    aggiornaStatoAccesso();
});

linkNotizie.addEventListener("click", function (event) {
    event.preventDefault();
    sezioneMappa.hidden = true;
    sezioneSegnala.hidden = true;
    sezioneNotizie.hidden = false;
    aggiornaBacheca();
});

const selectStazione = document.getElementById("stazione");
const inputAltro = document.getElementById("stazione-altro");
const labelAltro = document.getElementById("label-stazione-altro");

selectStazione.addEventListener("change", function () {
    if (selectStazione.value === "altro") {
        inputAltro.hidden = false;
        if (labelAltro) labelAltro.hidden = false;
        inputAltro.required = true;
    } else {
        inputAltro.hidden = true;
        if (labelAltro) labelAltro.hidden = true;
        inputAltro.required = false;
    }
});

const stazioni = [];

const datalistaStazioni = document.getElementById("lista-stazioni");
const listaStazioniUI = document.getElementById("lista-stazioni-ui");

const formRicerca = document.querySelector("#sezione-mappa form");
const inputRicerca = document.getElementById("cerca-stazione");

formRicerca.addEventListener("submit", function (event) {
    event.preventDefault();
    const testoCercato = inputRicerca.value.trim().toLowerCase();
    if (testoCercato === "") return;

    let trovata = false;

    for (let i = 0; i < stazioni.length; i++) {
        let nomeStazione = stazioni[i].nome.toLowerCase();

        if (nomeStazione.includes(testoCercato)) {
            map.setView([stazioni[i].lat, stazioni[i].lng], 16);
            stazioni[i].marker.openPopup();
            trovata = true;
            break;
        }
    }

    if (!trovata) {
        alert("Nessuna stazione trovata. Prova a scrivere solo una parte del nome.");
    }
});

const formSegnala = document.getElementById("form-segnala");
const selectCategoria = document.getElementById("categoria");
const selectGravita = document.getElementById("gravita");
const textareaDescrizione = document.getElementById("descrizione");
const esitoSegnalazione = document.getElementById("esito-segnalazione");
const avvisoAccesso = document.getElementById("avviso-accesso");
const bottoneInvia = document.getElementById("btn-invia");
const bacheca = document.getElementById("bacheca");
const statoBacheca = document.getElementById("stato-bacheca");

let segnalazioniCache = [];
let ultimoContenuto = null;
let ultimoContenutoMarker = null;

function mostraEsitoSegnalazione(testo, isErrore = false) {
    if (!esitoSegnalazione) return;
    esitoSegnalazione.textContent = testo;
    esitoSegnalazione.hidden = false;
    esitoSegnalazione.classList.remove("alert-success", "alert-danger");
    esitoSegnalazione.classList.add(isErrore ? "alert-danger" : "alert-success");
}

formSegnala.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (esitoSegnalazione) esitoSegnalazione.hidden = true;

    if (!utenteAutenticato) {
        if (avvisoAccesso) avvisoAccesso.hidden = false;
        return;
    }

    let stazioneId = "";
    let nomeStazione = "";

    if (selectStazione.value === "altro") {
        nomeStazione = inputAltro.value.trim();
        stazioneId = "altro_" + nomeStazione.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    } else {
        nomeStazione = selectStazione.options[selectStazione.selectedIndex].text.trim();
        const stazioneTrovata = stazioni.find((s) => s.nome === nomeStazione);
        stazioneId = stazioneTrovata ? String(stazioneTrovata.id) : selectStazione.value;
    }

    const categoria = selectCategoria ? selectCategoria.value.trim() : "";
    const gravita = selectGravita ? selectGravita.value.trim() : "";
    const descrizione = textareaDescrizione.value.trim();

    if (!stazioneId || !nomeStazione || !categoria || !gravita || !descrizione) {
        mostraEsitoSegnalazione("Compila tutti i campi obbligatori prima di inviare.", true);
        return;
    }

    try {
        const risposta = await fetch("/api/segnalazioni", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                stazione_id: stazioneId,
                stazione_nome: nomeStazione,
                categoria: categoria,
                gravita: gravita,
                descrizione: descrizione
            })
        });

        const dati = await risposta.json();

        if (risposta.status === 401) {
            window.location.href = "/login";
            return;
        }

        if (!risposta.ok) {
            mostraEsitoSegnalazione(dati.errore || "Errore durante l'invio della segnalazione.", true);
            return;
        }

        formSegnala.reset();
        inputAltro.hidden = true;
        if (labelAltro) labelAltro.hidden = true;
        inputAltro.required = false;

        ultimoContenuto = null;
        ultimoContenutoMarker = null;
        await aggiornaBacheca();
        aggiornaMarker();

        sezioneSegnala.hidden = true;
        sezioneNotizie.hidden = false;
    } catch (errore) {
        mostraEsitoSegnalazione("Errore di rete durante l'invio della segnalazione.", true);
    }
});

async function caricaSegnalazioniDaServer() {
    const risposta = await fetch("/api/segnalazioni");
    if (!risposta.ok) {
        throw new Error("Errore HTTP " + risposta.status);
    }
    return await risposta.json();
}

async function aggiornaBacheca() {
    try {
        const segnalazioni = await caricaSegnalazioniDaServer();
        segnalazioniCache = segnalazioni;

        const firma = JSON.stringify(segnalazioni);
        if (firma === ultimoContenuto) return;
        ultimoContenuto = firma;

        bacheca.innerHTML = "";

        if (segnalazioni.length === 0) {
            const vuoto = document.createElement("p");
            vuoto.textContent = "Nessuna segnalazione per ora.";
            bacheca.appendChild(vuoto);
            statoBacheca.textContent = "0 segnalazioni";
            return;
        }

        segnalazioni.forEach(function (segnalazione) {
            const riquadro = document.createElement("article");
            riquadro.className = "segnalazione";

            const info = document.createElement("p");
            info.className = "segnalazione-info";
            const nomeStaz = document.createElement("strong");
            nomeStaz.textContent = segnalazione.stazione_nome;
            info.appendChild(nomeStaz);
            info.appendChild(document.createTextNode(" · Gravità: " + segnalazione.gravita));

            const testo = document.createElement("p");
            testo.textContent = segnalazione.descrizione || "";

            riquadro.appendChild(info);
            riquadro.appendChild(testo);
            bacheca.appendChild(riquadro);
        });

        statoBacheca.textContent = segnalazioni.length === 1
            ? "1 segnalazione"
            : segnalazioni.length + " segnalazioni";
    } catch (errore) {
        statoBacheca.textContent = "Impossibile caricare le segnalazioni dal server.";
    }
}

const SOGLIA_ARANCIONE = 3;
const SOGLIA_ROSSO = 6;

function trovaStazione(testo) {
    const cercato = String(testo || "").trim().toLowerCase();
    if (cercato === "") return null;

    for (let i = 0; i < stazioni.length; i++) {
        if (stazioni[i].nome.toLowerCase() === cercato) return stazioni[i];
    }

    const simili = stazioni.filter(function (stazione) {
        return stazione.nome.toLowerCase().includes(cercato);
    });
    if (simili.length === 1) return simili[0];

    return null;
}

function creaIcona(numero) {
    let colore = "giallo";
    if (numero >= SOGLIA_ROSSO) {
        colore = "rosso";
    } else if (numero >= SOGLIA_ARANCIONE) {
        colore = "arancione";
    }
    return L.divIcon({
        className: "segnaposto segnaposto-" + colore,
        html: String(numero),
        iconSize: [34, 34],
        popupAnchor: [0, -18]
    });
}

function creaPopup(stazione, testoHtml) {
    const contenitore = document.createElement("div");
    contenitore.innerHTML = testoHtml;

    // il bottone compare solo se l'utente ha fatto login
    if (utenteAutenticato) {
        const bottone = document.createElement("button");
        bottone.type = "button";
        bottone.className = "btn btn-outline-primary btn-sm mt-2";
        bottone.textContent = "⭐ Segui";

        const esito = document.createElement("p");
        esito.className = "small mb-0 mt-1";

        bottone.addEventListener("click", async function () {
            bottone.disabled = true;
            try {
                const risposta = await fetch("/api/preferiti", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        stazione_id: stazione.id,
                        stazione_nome: stazione.nome
                    })
                });
                if (risposta.status === 201) {
                    esito.textContent = "Stazione seguita";
                } else if (risposta.status === 409) {
                    esito.textContent = "Segui già questa stazione";
                } else if (risposta.status === 401) {
                    esito.textContent = "Accedi per seguire una stazione";
                } else {
                    esito.textContent = "Errore, riprova";
                    bottone.disabled = false;
                }
            } catch (errore) {
                esito.textContent = "Errore di rete";
                bottone.disabled = false;
            }
        });

        contenitore.appendChild(bottone);
        contenitore.appendChild(esito);
    }
    return contenitore;
}

function aggiornaMarker() {
    const firma = JSON.stringify(segnalazioniCache);
    if (firma === ultimoContenutoMarker) return;
    ultimoContenutoMarker = firma;

    stazioni.forEach(function (stazione) {
        stazione.numeroSegnalazioni = 0;
    });

    segnalazioniCache.forEach(function (segnalazione) {
        const stazione = trovaStazione(segnalazione.stazione_nome);
        if (stazione !== null) {
            stazione.numeroSegnalazioni++;
        }
    });

    stazioni.forEach(function (stazione) {
        if (stazione.marker) {
            map.removeLayer(stazione.marker);
        }
        const numero = stazione.numeroSegnalazioni;
        let testoPopup = `<strong>${escapi(stazione.nome)}</strong><br>${stazione.stato}<br>${stazione.fonte}`;

        if (numero === 0) {
            stazione.marker = L.marker([stazione.lat, stazione.lng])
                .addTo(map)
                .bindPopup(function () { return creaPopup(stazione, testoPopup); });
        } else {
            let scritta = numero + " segnalazioni";
            if (numero === 1) scritta = "1 segnalazione";
            testoPopup += `<br><strong>${scritta}</strong> degli utenti`;

            stazione.marker = L.marker([stazione.lat, stazione.lng], {
                icon: creaIcona(numero),
                title: stazione.nome + ": " + scritta,
                alt: stazione.nome + ": " + scritta
            })
                .addTo(map)
                .bindPopup(function () { return creaPopup(stazione, testoPopup); });
        }
    });
    aggiornaListaStazioniUI();
}

const DURATA_CACHE = 24 * 60 * 60 * 1000;
const ANNI_VALIDITA = 3;
const statoStazioni = document.getElementById("stato-stazioni");
const spinnerStazioni = document.getElementById("spinner-stazioni");

function escapi(testo) {
    return String(testo || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, '&quot;');
}

async function scaricaElementi() {
    const salvato = JSON.parse(localStorage.getItem("cacheStazioni"));

    if (salvato !== null && Date.now() - salvato.ora < DURATA_CACHE) {
        return { elementi: salvato.elementi, ora: salvato.ora, vecchi: false };
    }

    try {
        const risposta = await fetch("/api/stazioni");
        if (!risposta.ok) throw new Error("Errore HTTP " + risposta.status);
        const dati = await risposta.json();

        localStorage.setItem("cacheStazioni", JSON.stringify({ elementi: dati.elements, ora: Date.now() }));
        return { elementi: dati.elements, ora: Date.now(), vecchi: false };
    } catch (errore) {
        if (salvato !== null) {
            return { elementi: salvato.elementi, ora: salvato.ora, vecchi: true };
        }
        throw errore;
    }
}

function leggiAccessibilita(tag, timestamp) {
    const data = new Date(timestamp);
    let fonte = "Fonte: OpenStreetMap, data di aggiornamento non disponibile";
    let datoVecchio = true;

    if (!isNaN(data.getTime())) {
        fonte = "Fonte: OpenStreetMap, aggiornato il " + data.toLocaleDateString("it-IT");
        datoVecchio = (Date.now() - data.getTime()) > ANNI_VALIDITA * 365 * 24 * 60 * 60 * 1000;
    }

    if (tag.wheelchair === undefined) {
        return { livello: "sconosciuta", stato: "Accessibilità sconosciuta (dato assente)", fonte: fonte };
    }
    if (datoVecchio) {
        return { livello: "sconosciuta", stato: "Accessibilità sconosciuta (dato non aggiornato)", fonte: fonte };
    }
    if (tag.wheelchair === "yes" || tag.wheelchair === "designated") {
        return { livello: "si", stato: "Accessibile per sedia a rotelle", fonte: fonte };
    }
    if (tag.wheelchair === "limited") {
        return { livello: "limitata", stato: "Parzialmente accessibile per sedia a rotelle", fonte: fonte };
    }
    if (tag.wheelchair === "no") {
        return { livello: "no", stato: "Non accessibile per sedia a rotelle", fonte: fonte };
    }
    return { livello: "sconosciuta", stato: "Accessibilità sconosciuta (valore non riconosciuto)", fonte: fonte };
}

function creaStazioneDaOsm(elemento) {
    if (!elemento.tags || !elemento.tags.name) return null;

    let lat = elemento.lat;
    let lng = elemento.lon;
    if (lat === undefined && elemento.center) {
        lat = elemento.center.lat;
        lng = elemento.center.lon;
    }
    if (lat === undefined || lng === undefined) return null;

    const accessibilita = leggiAccessibilita(elemento.tags, elemento.timestamp);
    return {
        id: String(elemento.id),
        nome: elemento.tags.name,
        lat: lat,
        lng: lng,
        accessibilita: accessibilita.livello,
        stato: accessibilita.stato,
        fonte: accessibilita.fonte
    };
}

function riempiMenuStazioni() {
    const opzioneAltro = selectStazione.querySelector("option[value='altro']");
    stazioni.forEach(function (stazione) {
        const opzione = document.createElement("option");
        opzione.value = stazione.nome;
        opzione.textContent = stazione.nome;
        selectStazione.insertBefore(opzione, opzioneAltro);
    });
}

function aggiornaListaStazioniUI() {
    if (!listaStazioniUI) return;
    listaStazioniUI.innerHTML = "";

    stazioni.forEach(function (stazione) {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";

        const nome = document.createElement("strong");
        nome.textContent = stazione.nome;

        const badge = document.createElement("span");
        const num = stazione.numeroSegnalazioni || 0;
        badge.textContent = num === 1 ? "1 segnalazione" : num + " segnalazioni";

        btn.appendChild(nome);
        btn.appendChild(badge);

        btn.addEventListener("click", function () {
            map.setView([stazione.lat, stazione.lng], 16);
            if (stazione.marker) {
                stazione.marker.openPopup();
            }
        });

        li.appendChild(btn);
        listaStazioniUI.appendChild(li);
    });
}

function mostraStazioni() {
    stazioni.sort(function (a, b) {
        return a.nome.localeCompare(b.nome, "it");
    });

    stazioni.forEach(function (stazione) {
        const opzione = document.createElement("option");
        opzione.value = stazione.nome;
        datalistaStazioni.appendChild(opzione);
    });

    riempiMenuStazioni();
    ultimoContenutoMarker = null;
    aggiornaMarker();
    aggiornaListaStazioniUI();
}

async function caricaStazioni() {
    spinnerStazioni.hidden = false;
    statoStazioni.textContent = "Caricamento delle stazioni da OpenStreetMap, non riavviare la pagina...";

    try {
        const risultato = await scaricaElementi();

        risultato.elementi.forEach(function (elemento) {
            const nuova = creaStazioneDaOsm(elemento);
            if (nuova === null) return;

            const giaPresente = stazioni.find(function (stazione) {
                return stazione.nome.toLowerCase() === nuova.nome.toLowerCase();
            });

            if (giaPresente === undefined) {
                stazioni.push(nuova);
            } else if (giaPresente.accessibilita === "sconosciuta" && nuova.accessibilita !== "sconosciuta") {
                Object.assign(giaPresente, nuova);
            }
        });

        if (stazioni.length === 0) {
            statoStazioni.textContent = "Nessuna stazione trovata in questa zona.";
            return;
        }

        mostraStazioni();

        const conDato = stazioni.filter(function (stazione) {
            return stazione.accessibilita !== "sconosciuta";
        }).length;
        let messaggio = stazioni.length + " stazioni caricate da OpenStreetMap, " + conDato + " con accessibilità nota.";
        if (risultato.vecchi) {
            messaggio += " Internet non disponibile: copia salvata il " + new Date(risultato.ora).toLocaleDateString("it-IT") + ".";
        }
        statoStazioni.textContent = messaggio;
    } catch (errore) {
        statoStazioni.textContent = "Impossibile caricare le stazioni. Riprova più tardi.";
    }
    finally {
        spinnerStazioni.hidden = true;
    }
}

async function avviaApp() {
    await aggiornaStatoAccesso();
    await aggiornaBacheca();
    await caricaStazioni();
    aggiornaMarker();

    setInterval(async function () {
        await aggiornaBacheca();
        aggiornaMarker();
    }, 3000);
}

avviaApp();

if ("serviceWorker" in navigator) {
    window.addEventListener("load", async () => {
        try {
            await navigator.serviceWorker.register("/sw.js");
            console.log("Service Worker registrato con successo");
        } catch (errore) {
            console.error("Errore nella registrazione del Service Worker:", errore);
        }
    });
}