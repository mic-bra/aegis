// Cerca utente con la mail e password inseriti nel campo.
// Se non lo trova dà un messaggio di errore (non specifica cosa è sbagliato).
// Se l'operazione avviene con successo si va a conferma.

const formLogin = document.getElementById("form-login");
const messaggioErrore = document.getElementById("messaggio-errore");

formLogin.addEventListener("submit", async function (event) {
    event.preventDefault();
    messaggioErrore.hidden = true;
    messaggioErrore.textContent = "";

    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;

    try {
        const risposta = await fetch("/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });
        const dati = await risposta.json();

        if (!risposta.ok) {
            messaggioErrore.textContent = dati.errore || "Credenziali non valide.";
            messaggioErrore.hidden = false;
            return;
        }

        window.location.href = "/conferma";
    } catch (errore) {
        messaggioErrore.textContent = "Errore di connessione";
        messaggioErrore.hidden = false;
    }
});