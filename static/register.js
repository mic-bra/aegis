// Manda a register il nuovo utente registrato: se tutto ok conferma, altrimenti produce errore "errore durante la registrazione"
const formRegister = document.getElementById("form-register");
const messaggioErrore = document.getElementById("messaggio-errore");

formRegister.addEventListener("submit", async function (event) {
    event.preventDefault();
    messaggioErrore.hidden = true;
    messaggioErrore.textContent = "";

    const nuovoUtente = {
        nome: document.getElementById("nome").value.trim(),
        cognome: document.getElementById("cognome").value.trim(),
        email: document.getElementById("email").value.trim().toLowerCase(),
        password: document.getElementById("password").value
    };

    try {
        const risposta = await fetch("/register", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(nuovoUtente)
        });
        const dati = await risposta.json();

        if (!risposta.ok) {
            messaggioErrore.textContent = dati.errore || "Errore durante la registrazione";
            messaggioErrore.hidden = false;
            return;
        }

        window.location.href = "/conferma";
    } catch (errore) {
        messaggioErrore.textContent = "Errore di connessione";
        messaggioErrore.hidden = false;
    }
});