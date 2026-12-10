async function mostraNomeUtente() {
    try {
        const risposta = await fetch("/api/sessione");
        const dati = await risposta.json();
        if (!dati.autenticato) {
            window.location.href = "/"; //torna alla home se non ha fatto accesso
        } else {
            document.getElementById("nome-utente").textContent = dati.username;
        }
    } catch (errore) {
        window.location.href = "/";
    }
}

mostraNomeUtente();