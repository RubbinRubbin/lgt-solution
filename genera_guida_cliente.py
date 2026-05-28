"""
Guida cliente Luzzi - versione telegrafica.

Stile: solo elenchi puntati / numerati. Niente discorsi. Per ogni passo,
un'azione concreta + (opzionale) box screenshot della UI reale.

I loghi delle aziende sono scaricati in assets_guida/ e incorporati come
icone di sezione.

Output: "Guida Cliente Luzzi - Cosa serve.pdf"
"""

import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, ListFlowable,
    ListItem, KeepTogether, PageBreak, Image,
)

BASE = r"C:\Users\rubbi\Desktop\LAVORO\ATTUALE\AI\PROGETTI TROTTA\Luzzi"
OUTPUT = os.path.join(BASE, "Guida Cliente Luzzi - Cosa serve.pdf")
ASSETS = os.path.join(BASE, "assets_guida")

LOGO = {
    "twilio":     os.path.join(ASSETS, "twilio_256.png"),
    "elevenlabs": os.path.join(ASSETS, "elevenlabs_256.png"),
    "anthropic":  os.path.join(ASSETS, "anthropic_256.png"),
    "resend":     os.path.join(ASSETS, "resend_256.png"),
    "calendar":   os.path.join(ASSETS, "google_calendar.png"),
    "google":     os.path.join(ASSETS, "google_256.png"),
}

# --- Palette ---
INK    = colors.HexColor("#0F1115")
GREY   = colors.HexColor("#4A4F5A")
GREY2  = colors.HexColor("#6B7280")
LIGHT  = colors.HexColor("#E5E7EB")
LIGHT2 = colors.HexColor("#F3F4F6")
PAPER  = colors.HexColor("#FAFAF7")
BRAND  = colors.HexColor("#1FB89F")
SUN    = colors.HexColor("#E5A937")
GREEN  = colors.HexColor("#2C9F6B")
RED    = colors.HexColor("#C0392B")
BLUE   = colors.HexColor("#2563EB")

styles = getSampleStyleSheet()

# --- Tipografia ---
TITLE = ParagraphStyle("TITLE", parent=styles["Heading1"], fontName="Helvetica-Bold",
                       fontSize=26, leading=30, textColor=INK, spaceAfter=6, alignment=TA_LEFT)
SUBTITLE = ParagraphStyle("SUB", parent=styles["BodyText"], fontName="Helvetica",
                          fontSize=12, leading=16, textColor=GREY, spaceAfter=14)
H1 = ParagraphStyle("H1", parent=styles["Heading1"], fontName="Helvetica-Bold",
                    fontSize=20, leading=24, textColor=INK, spaceBefore=4, spaceAfter=4)
H2 = ParagraphStyle("H2", parent=styles["Heading2"], fontName="Helvetica-Bold",
                    fontSize=12, leading=15, textColor=INK, spaceBefore=10, spaceAfter=4)
P = ParagraphStyle("P", parent=styles["BodyText"], fontName="Helvetica",
                   fontSize=10.5, leading=14, textColor=INK, spaceAfter=3, alignment=TA_LEFT)
STEP = ParagraphStyle("STEP", parent=P, fontSize=10.5, leading=14, spaceAfter=3, textColor=INK)
EYE = ParagraphStyle("EYE", parent=styles["BodyText"], fontName="Helvetica-Bold",
                     fontSize=9, leading=12, textColor=BRAND, spaceAfter=2)
SMALL = ParagraphStyle("SMALL", parent=P, fontSize=9, leading=12, textColor=GREY2)
SHOT_LABEL = ParagraphStyle("SHOT_LABEL", parent=P, fontName="Helvetica-Bold",
                            fontSize=9, leading=12, textColor=BLUE, alignment=TA_CENTER,
                            spaceBefore=1, spaceAfter=1)
SHOT_DESC = ParagraphStyle("SHOT_DESC", parent=P, fontSize=9, leading=11,
                           textColor=GREY, alignment=TA_CENTER, spaceAfter=1)


def header_footer(canv, doc):
    canv.saveState()
    canv.setStrokeColor(LIGHT); canv.setLineWidth(0.5)
    canv.line(2 * cm, A4[1] - 1.5 * cm, A4[0] - 2 * cm, A4[1] - 1.5 * cm)
    canv.setFont("Helvetica-Bold", 8); canv.setFillColor(GREY)
    canv.drawString(2 * cm, A4[1] - 1.2 * cm, "ALTALOGIK")
    canv.setFont("Helvetica", 8)
    canv.drawString(3.4 * cm, A4[1] - 1.2 * cm,
                    "\xb7  LGT Solution \xb7 Guida per il cliente")
    canv.line(2 * cm, 1.5 * cm, A4[0] - 2 * cm, 1.5 * cm)
    canv.setFont("Helvetica", 8); canv.setFillColor(GREY)
    canv.drawString(2 * cm, 1.05 * cm, "Altalogik \xb7 we provide solutions.")
    canv.drawRightString(A4[0] - 2 * cm, 1.05 * cm, f"Pag. {doc.page}")
    canv.restoreState()


# --- Componenti ---
def card(title, body, color=BRAND):
    t = Table([[Paragraph(f'<font color="white"><b>{title}</b></font>', P)],
               [Paragraph(body, P)]], colWidths=[A4[0] - 4 * cm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), color),
        ("BACKGROUND", (0, 1), (-1, 1), PAPER),
        ("BOX", (0, 0), (-1, -1), 0.6, color),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    return t


def info(body, color=BLUE):
    t = Table([[Paragraph(body, P)]], colWidths=[A4[0] - 4 * cm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), LIGHT2),
        ("LINEBEFORE", (0, 0), (0, -1), 2.2, color),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


def num(items):
    return ListFlowable(
        [ListItem(Paragraph(t, STEP), leftIndent=16, value=i + 1) for i, t in enumerate(items)],
        bulletType="1", bulletColor=BRAND, leftIndent=22,
        bulletFontName="Helvetica-Bold", bulletFontSize=10.5,
    )


def bul(items, color=BRAND):
    return ListFlowable(
        [ListItem(Paragraph(t, STEP), leftIndent=10, value="•") for t in items],
        bulletType="bullet", bulletColor=color, leftIndent=16, bulletFontSize=10,
    )


def shot(code, desc, h=4.0):
    inner = [Paragraph(f"<b>SCREENSHOT \xb7 {code}</b>", SHOT_LABEL),
             Paragraph(desc, SHOT_DESC)]
    t = Table([[inner]], colWidths=[A4[0] - 4 * cm], rowHeights=[h * cm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFF")),
        ("BOX", (0, 0), (-1, -1), 1.0, BLUE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ALIGN",  (0, 0), (-1, -1), "CENTER"),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
    ]))
    return t


def section_with_logo(eyebrow, title_text, logo_key, subtitle=None):
    """Intestazione di sezione con logo del servizio a sinistra."""
    try:
        img = Image(LOGO[logo_key], width=1.5 * cm, height=1.5 * cm)
    except Exception:
        img = Paragraph("", P)
    left = img
    right = [Paragraph(eyebrow, EYE), Paragraph(title_text, H1)]
    if subtitle:
        right.append(Paragraph(subtitle, SMALL))
    t = Table([[left, right]], colWidths=[2.2 * cm, A4[0] - 4 * cm - 2.2 * cm])
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def consegna(items):
    """Box verde con 'Cosa mi mandi a fine sezione'."""
    body = "<br/>".join([f"• {x}" for x in items])
    return card("Quando hai finito mandami:", body, GREEN)


# ============================================================
# BUILD
# ============================================================

def build():
    doc = SimpleDocTemplate(
        OUTPUT, pagesize=A4,
        leftMargin=2 * cm, rightMargin=2 * cm,
        topMargin=2 * cm, bottomMargin=1.9 * cm,
        title="LGT Solution - Guida cliente",
        author="Altalogik",
    )
    s = []

    # ---------- COPERTINA ----------
    s.append(Spacer(1, 1.2 * cm))
    s.append(Paragraph("PER GIUSEPPE LUZZI \xb7 LGT SOLUTION", EYE))
    s.append(Paragraph("Cosa devi mandarmi", TITLE))
    s.append(Paragraph(
        "Lista di azioni da fare, in ordine. Niente discorsi. "
        "Per ogni passo: cosa cliccare, dove guardare, cosa annotare.", SUBTITLE))

    s.append(card("Le 5 cose, in fila",
                  "<b>1.</b> Registrare la tua voce (5-10 min).<br/>"
                  "<b>2.</b> Aprire 4 account: Twilio, ElevenLabs, Anthropic, Resend.<br/>"
                  "<b>3.</b> Lista clienti in Excel (4 colonne).<br/>"
                  "<b>4.</b> Numero di emergenza per il trasferimento chiamata.<br/>"
                  "<b>5.</b> Login dashboard + 1 clic 'Collega Google Calendar'.",
                  BRAND))

    s.append(Spacer(1, 0.3 * cm))
    s.append(Paragraph("Regole valide per tutto", H2))
    s.append(bul([
        "Stessa <b>email aziendale</b> sui 4 siti.",
        "<b>Carta aziendale</b> sempre a portata di mano.",
        "Per ogni sito annota su un foglio: <b>nome sito \xb7 email \xb7 password</b>.",
        "Password me le mandi via <b>WhatsApp</b> o servizio cifrato. Mai email normale.",
        "Se non capisci una cosa: <b>fermati e scrivimi</b>. Non indovinare.",
    ]))

    s.append(Spacer(1, 0.3 * cm))
    s.append(card("Legenda riquadri",
                  "<b>verde</b> = cosa mandarmi  \xb7  "
                  "<b>arancione</b> = attenzione  \xb7  "
                  "<b>azzurro</b> = qui va lo screenshot  \xb7  "
                  "<b>grigio</b> = nota",
                  BRAND))

    s.append(Spacer(1, 0.4 * cm))
    s.append(Paragraph("Indice", H2))
    indice = [
        ("Parte 1", "Voce - registrazione", "p. 2"),
        ("Parte 2", "I 4 account", "p. 3"),
        ("  2.1", "Twilio", "p. 4"),
        ("  2.2", "ElevenLabs", "p. 5"),
        ("  2.3", "Anthropic", "p. 6"),
        ("  2.4", "Resend", "p. 7"),
        ("Parte 3", "Lista clienti Excel", "p. 8"),
        ("Parte 4", "Numero di emergenza", "p. 9"),
        ("Parte 5", "Google Calendar", "p. 9"),
        ("Parte 6", "Checklist finale", "p. 10"),
    ]
    rows = [[Paragraph(f"<b>{a}</b>", P), Paragraph(b, P),
             Paragraph(f'<font color="#6B7280">{c}</font>', P)] for a, b, c in indice]
    t = Table(rows, colWidths=[2.5 * cm, 11 * cm, 3 * cm])
    t.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, -2), 0.3, LIGHT),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 3),
        ("RIGHTPADDING", (0, 0), (-1, -1), 3),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    s.append(t)

    # ---------- PARTE 1 - VOCE ----------
    s.append(PageBreak())
    s.append(Paragraph("PARTE 1", EYE))
    s.append(Paragraph("Registrare la tua voce", H1))

    s.append(Paragraph("Cosa serve", H2))
    s.append(bul([
        "Stanza silenziosa (no TV, no traffico, no condizionatore).",
        "Cellulare o microfono.",
        "Un testo qualsiasi da leggere (libro, articolo, Wikipedia).",
    ]))

    s.append(Paragraph("Azioni", H2))
    s.append(num([
        "Apri <b>Memo Vocali</b> (iPhone) o <b>Registratore</b> (Android).",
        "Tieni il telefono <b>a 20 cm dalla bocca</b>.",
        "Premi <b>Registra</b>.",
        "Leggi a voce normale per <b>5-10 minuti</b>.",
        "Se ti incepi: <b>NON</b> rifare da capo. Riprendi dalla frase.",
        "Premi <b>Stop</b>, salva, mandami il file su WhatsApp.",
    ]))

    s.append(Spacer(1, 0.2 * cm))
    s.append(card("Attenzione",
                  "NO copione preparato. Serve la tua voce <b>naturale</b>, "
                  "come quando parli ai clienti.", SUN))

    s.append(Spacer(1, 0.2 * cm))
    s.append(consegna([
        "<b>File audio</b> .m4a o .mp3 da 5-10 minuti, voce pulita.",
    ]))

    # ---------- PARTE 2 - INTRO 4 ACCOUNT ----------
    s.append(PageBreak())
    s.append(Paragraph("PARTE 2", EYE))
    s.append(Paragraph("I 4 account", H1))

    s.append(Paragraph("A cosa servono", H2))
    rows = [
        [Image(LOGO["twilio"], width=0.9*cm, height=0.9*cm),
         Paragraph("<b>Twilio</b>", P),
         Paragraph("il telefono - da qui partono le chiamate", P)],
        [Image(LOGO["elevenlabs"], width=0.9*cm, height=0.9*cm),
         Paragraph("<b>ElevenLabs</b>", P),
         Paragraph("la voce - fa parlare l'agente con la tua voce", P)],
        [Image(LOGO["anthropic"], width=0.9*cm, height=0.9*cm),
         Paragraph("<b>Anthropic</b>", P),
         Paragraph("l'intelligenza - decide cosa dire, legge le bollette", P)],
        [Image(LOGO["resend"], width=0.9*cm, height=0.9*cm),
         Paragraph("<b>Resend</b>", P),
         Paragraph("le email - solleciti automatici ai clienti", P)],
    ]
    t = Table(rows, colWidths=[1.4*cm, 3.0*cm, A4[0] - 4*cm - 4.4*cm])
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("BACKGROUND", (0, 0), (-1, -1), PAPER),
        ("BOX", (0, 0), (-1, -1), 0.5, LIGHT),
        ("INNERGRID", (0, 0), (-1, -1), 0.3, LIGHT),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    s.append(t)

    s.append(Spacer(1, 0.3 * cm))
    s.append(Paragraph("Cosa fai (sempre questi 4 passi)", H2))
    s.append(num([
        "Apri il sito.",
        "Ti registri con email aziendale + password forte.",
        "Confermi l'email cliccando il link che ricevi.",
        "Inserisci la carta aziendale dove richiesto.",
    ]))

    s.append(Spacer(1, 0.2 * cm))
    s.append(Paragraph("Cosa NON fai (lo faccio io)", H2))
    s.append(bul([
        "NO comprare numeri, NO creare chiavi API.",
        "NO caricare la voce su ElevenLabs (mandami solo il file).",
        "NO scrivere template email, NO verificare domini.",
        "NO scegliere modelli AI, NO impostare webhook.",
    ], RED))

    s.append(Spacer(1, 0.3 * cm))
    s.append(card("Costi totali stimati / mese (regime iniziale)",
                  "Twilio: ~1 € numero + chiamate a consumo (~0,03 €/min)  \xb7  "
                  "ElevenLabs: ~22 $ (piano Creator)  \xb7  "
                  "Anthropic: a consumo (~1 cent / chiamata)  \xb7  "
                  "Resend: gratis fino a 3.000 email/mese.",
                  BRAND))

    # ---------- 2.1 TWILIO ----------
    s.append(PageBreak())
    s.append(section_with_logo("PARTE 2.1", "Twilio - il telefono",
                               "twilio",
                               "Apri questo per primo: richiede verifica del documento."))

    s.append(Paragraph("Azioni", H2))
    s.append(num([
        "Vai su <b>twilio.com</b>.",
        "Clicca <b>Sign up</b> in alto a destra.",
    ]))
    s.append(shot("TW-01", "Homepage twilio.com - pulsante 'Sign up' in alto a destra"))

    s.append(num([
        "Compila: <b>nome</b>, <b>cognome</b>, <b>email aziendale</b>, <b>password</b>.",
        "<b>Annota email + password</b> sul foglio.",
        "Conferma email (clicca il link arrivato in casella).",
    ]))
    s.append(shot("TW-02", "Form registrazione Twilio: nome / cognome / email / password"))

    s.append(num([
        "Inserisci <b>numero cellulare</b> (con +39).",
        "Inserisci il <b>codice SMS</b> ricevuto.",
    ]))
    s.append(shot("TW-03", "Pagina 'Verify your phone number' - campo numero italiano"))

    s.append(num([
        "Risposte al questionario iniziale: <i>Voice / Make outbound calls / "
        "Italian / Business</i>. Salta se puoi.",
        "Cerca <b>Upgrade</b> in alto a destra (o menu <b>Admin → Billing</b>).",
        "Inserisci <b>carta aziendale</b> + dati LGT Solution.",
        "Carica <b>20 $</b> di credito iniziale.",
    ]))
    s.append(shot("TW-04", "Console Twilio con badge 'Trial' + pagina Billing con form carta", h=4.5))

    s.append(consegna([
        "<b>Email</b> usata su twilio.com",
        "<b>Password</b> scelta",
    ]))

    # ---------- 2.2 ELEVENLABS ----------
    s.append(PageBreak())
    s.append(section_with_logo("PARTE 2.2", "ElevenLabs - la voce",
                               "elevenlabs",
                               "Clona la tua voce. ATTENZIONE: serve piano a pagamento."))

    s.append(card("Attenzione - NO piano gratis",
                  "Il piano <b>Free</b> non clona le voci. Devi prendere "
                  "il piano <b>Creator</b> (~22 $/mese). Se non sei sicuro: "
                  "<b>fermati prima di pagare</b> e scrivimi.", SUN))

    s.append(Paragraph("Azioni", H2))
    s.append(num([
        "Vai su <b>elevenlabs.io</b>.",
        "Clicca <b>Sign up</b> in alto a destra.",
        "Email aziendale (stessa di Twilio) + password forte. <b>Annota.</b>",
        "Conferma email.",
    ]))
    s.append(shot("EL-01", "Homepage elevenlabs.io + form registrazione"))

    s.append(num([
        "In alto a destra: <b>icona profilo</b> → <b>Subscription</b>.",
        "Scegli il piano <b>Creator</b> (~22 $).",
        "Inserisci <b>carta aziendale</b> + dati LGT Solution.",
        "<b>NO Free.</b>",
    ]))
    s.append(shot("EL-02", "Pagina piani ElevenLabs - evidenziato il piano 'Creator' (NON Free)", h=4.5))

    s.append(consegna([
        "<b>Email</b> usata su elevenlabs.io",
        "<b>Password</b> scelta",
        "Conferma: <b>'ho preso il piano Creator'</b>",
    ]))

    # ---------- 2.3 ANTHROPIC ----------
    s.append(PageBreak())
    s.append(section_with_logo("PARTE 2.3", "Anthropic - l'intelligenza",
                               "anthropic",
                               "Pagamento a consumo (non mensile). Carica 20 $ iniziali."))

    s.append(Paragraph("Azioni", H2))
    s.append(num([
        "Vai su <b>console.anthropic.com</b>.",
        "Clicca <b>Sign up</b>.",
        "Email aziendale + password forte. <b>Annota.</b>",
        "Conferma email.",
    ]))
    s.append(shot("AN-01", "Pagina console.anthropic.com con 'Sign up' + form registrazione"))

    s.append(num([
        "In basso a sinistra: clicca sulla tua <b>iniziale</b> → menu.",
        "Clicca <b>Billing</b>.",
        "Clicca <b>Add credit</b> (Aggiungi credito).",
        "Carta aziendale → <b>20 $</b>.",
    ]))
    s.append(shot("AN-02", "Console Anthropic - menu utente con 'Billing' + pagina Billing con 'Add credit'", h=4.5))

    s.append(consegna([
        "<b>Email</b> usata su console.anthropic.com",
        "<b>Password</b> scelta",
        "Conferma: <b>'ho caricato 20 $ di credito'</b>",
    ]))

    # ---------- 2.4 RESEND ----------
    s.append(PageBreak())
    s.append(section_with_logo("PARTE 2.4", "Resend - le email",
                               "resend",
                               "Il pi\xf9 semplice. Il piano gratis basta per iniziare."))

    s.append(Paragraph("Azioni", H2))
    s.append(num([
        "Vai su <b>resend.com</b>.",
        "Clicca <b>Sign up</b> in alto a destra.",
        "Email aziendale + password forte. <b>Annota.</b>",
        "Conferma email.",
        "Se ti chiede carta: <b>carta aziendale</b>. Se non te la chiede: salta.",
    ]))
    s.append(shot("RE-01", "Homepage resend.com + form registrazione"))

    s.append(consegna([
        "<b>Email</b> usata su resend.com",
        "<b>Password</b> scelta",
    ]))

    s.append(Spacer(1, 0.3 * cm))
    s.append(card("Domanda preliminare",
                  "Hai gi\xe0 registrato il dominio <b>lgt-solution.it</b>? "
                  "Serve per mandare email professionali tipo "
                  "<i>noreply@lgt-solution.it</i>.<br/>"
                  "• <b>S\xec</b> → dimmelo, configuro DKIM/SPF io.<br/>"
                  "• <b>No</b> → prima di Resend scrivimi: lo registriamo "
                  "insieme (~10 €/anno).",
                  SUN))

    # ---------- PARTE 3 - LISTA ----------
    s.append(PageBreak())
    s.append(Paragraph("PARTE 3", EYE))
    s.append(Paragraph("Lista clienti Excel", H1))

    s.append(Paragraph("Struttura del file", H2))
    s.append(bul([
        "Formato: <b>.csv</b> oppure <b>.xlsx</b>.",
        "Riga 1 = titoli colonne (esatti, vedi sotto).",
        "Da riga 2 in poi: un cliente per riga.",
        "<b>4 colonne</b>: nome, telefono, referente, note.",
    ]))

    s.append(Spacer(1, 0.15 * cm))
    headers = ["nome", "telefono", "referente", "note"]
    samples = [
        ["Mario Rossi", "+39 333 1234567", "Giovanni Bianchi", "Cliente referral, gi\xe0 luce"],
        ["Anna Verdi", "+39 347 9876543", "Giovanni Bianchi", "Vuole preventivo gas"],
        ["Luca Neri", "+39 320 1112233", "Maria Esposito", ""],
    ]
    row1 = [Paragraph(f"<b>{h}</b>", P) for h in headers]
    rd = [row1] + [[Paragraph(c, P) for c in r] for r in samples]
    t = Table(rd, colWidths=[3.5*cm, 4*cm, 3.5*cm, 6*cm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), BRAND),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("BACKGROUND", (0, 1), (-1, -1), PAPER),
        ("BOX", (0, 0), (-1, -1), 0.5, LIGHT),
        ("INNERGRID", (0, 0), (-1, -1), 0.3, LIGHT),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    s.append(t)
    s.append(Paragraph("Esempio: cos\xec deve apparire il file aperto in Excel.",
                       ParagraphStyle("CAP", parent=P, fontSize=9, textColor=GREY2,
                                      alignment=TA_CENTER, spaceBefore=3)))

    s.append(Spacer(1, 0.2 * cm))
    s.append(Paragraph("Regole sulle colonne", H2))
    s.append(bul([
        "<b>nome</b>: nome e cognome per intero (es. Mario Rossi).",
        "<b>telefono</b>: con prefisso <b>+39</b>. Spazi/trattini ok.",
        "<b>referente</b>: chi te l'ha segnalato. Vuoto se nessuno.",
        "<b>note</b>: facoltativo. Es. 'vuole gas', 'chiamare dopo le 18'.",
    ]))

    s.append(Paragraph("Errori da evitare", H2))
    s.append(bul([
        "NO numeri senza +39.",
        "NO 2 numeri sulla stessa riga (fai 2 righe).",
        "NO colonne extra (indirizzo, codice fiscale, data nascita).",
    ], RED))

    s.append(Spacer(1, 0.2 * cm))
    s.append(consegna([
        "<b>File</b> .csv o .xlsx via WhatsApp o email criptata",
        "Nome consigliato: <i>lista-clienti-AAAA-MM.csv</i>",
    ]))

    # ---------- PARTE 4 - NUMERO EMERGENZA ----------
    s.append(PageBreak())
    s.append(Paragraph("PARTE 4", EYE))
    s.append(Paragraph("Numero di emergenza", H1))
    s.append(Paragraph(
        "Dove l'agente passa la chiamata quando il cliente vuole "
        "parlare con una persona vera.", SMALL))

    s.append(Paragraph("Scegli tra", H2))
    s.append(bul([
        "<b>Tuo cellulare</b> - opzione pi\xf9 semplice, funziona ovunque.",
        "<b>Fisso ufficio</b> - solo se c'\xe8 sempre qualcuno a rispondere.",
        "<b>Cellulare di un collaboratore</b> - se non vuoi prenderle tu.",
    ]))

    s.append(Paragraph("Formato risposta", H2))
    s.append(info(
        "Mandami una riga cos\xec:<br/><br/>"
        "<i>Principale: +39 333 1234567 (cellulare Giuseppe)<br/>"
        "Subordine: +39 091 1234567 (ufficio)</i><br/><br/>"
        "Se ne metti 2-3, il sistema li prova in ordine.",
        GREEN))

    s.append(Spacer(1, 0.2 * cm))
    s.append(Paragraph("Orari (gi\xe0 impostati)", H2))
    s.append(bul([
        "Luned\xec - sabato.",
        "9:00-13:00 e 15:00-19:00.",
        "Fuori da questi orari: nessuna chiamata.",
        "Vuoi cambiare? Scrivimelo.",
    ]))

    s.append(Spacer(1, 0.2 * cm))
    s.append(consegna([
        "<b>Numero/i</b> di destinazione del trasferimento",
    ]))

    # ---------- PARTE 5 - GOOGLE CALENDAR ----------
    s.append(Spacer(1, 0.5 * cm))
    s.append(section_with_logo("PARTE 5", "Google Calendar",
                               "calendar",
                               "Da fare DENTRO la dashboard, dopo che ti ho dato le credenziali admin. Quando l'agente fissa appuntamenti, te li scrive in agenda."))

    s.append(Paragraph("Prerequisiti (li preparo io)", H2))
    s.append(bul([
        "Dashboard live + le tue credenziali admin (<i>admin@lgt.it</i> / password).",
        "Avviso da me che il flusso \xe8 pronto.",
    ]))

    s.append(Paragraph("Azioni (tutto in dashboard)", H2))
    s.append(num([
        "Apri <b>dashboard-production-9163.up.railway.app</b>.",
        "Login con email + password admin.",
        "Nella home: vedi una <b>card arancione</b> 'Google Calendar non collegato'. "
        "Clicca <b>Collega Google Calendar</b>.",
        "Si apre Google: scegli l'<b>account Google</b> con il tuo calendario di lavoro.",
        "Schermata consenso \xe2 verifica chieda solo <b>Calendar</b> \xe2 "
        "clicca <b>Consenti</b>.",
        "Torni in dashboard: la card diventa <b>verde</b>, scritta "
        "'Google Calendar collegato'. Fatto.",
    ]))
    s.append(shot("GC-01", "Card dashboard 'Collega Google Calendar' (stato non connesso, sfondo brand)", h=4.0))
    s.append(shot("GC-02", "Pagina consenso Google con scope 'calendar.events' + pulsante 'Consenti'", h=4.0))
    s.append(shot("GC-03", "Card dashboard verde 'Google Calendar collegato' (dopo OAuth riuscito)", h=4.0))

    s.append(Spacer(1, 0.15 * cm))
    s.append(card("Se Google mostra 'App non verificata'",
                  "\xc8 normale per app sviluppate su misura. "
                  "Clicca <b>Avanzate</b> \xe2 <b>Vai a LGT Solution (non sicuro)</b>. "
                  "Se non te la senti, mandami screenshot.", SUN))

    # ---------- PARTE 6 - CHECKLIST ----------
    s.append(PageBreak())
    s.append(Paragraph("PARTE 6", EYE))
    s.append(Paragraph("Checklist finale", H1))
    s.append(Paragraph(
        "Quando tutto \xe8 pronto, mandami in <b>un unico messaggio</b>:", SMALL))

    s.append(Spacer(1, 0.2 * cm))

    items = [
        ("File audio voce", ".m4a o .mp3 da 5-10 minuti"),
        ("Twilio", "email + password"),
        ("ElevenLabs", "email + password + conferma piano Creator"),
        ("Anthropic", "email + password + conferma 20 $ caricati"),
        ("Resend", "email + password"),
        ("Dominio email", "hai gi\xe0 lgt-solution.it? S\xec/No"),
        ("Lista clienti", "file .csv o .xlsx con 4 colonne"),
        ("Numero emergenza", "numero/i in ordine"),
        ("Calendar", "screenshot 'collegato con successo'"),
    ]
    rows = []
    for i, (titolo, desc) in enumerate(items, 1):
        rows.append([
            Paragraph("☐", ParagraphStyle("CK", parent=P, fontSize=16, textColor=INK)),
            Paragraph(f"<b>{i}. {titolo}</b> — <font color='#4A4F5A'>{desc}</font>", P),
        ])
    t = Table(rows, colWidths=[1.0 * cm, A4[0] - 4 * cm - 1.0 * cm])
    t.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, -2), 0.3, LIGHT),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    s.append(t)

    s.append(Spacer(1, 0.3 * cm))
    s.append(card("Come mandarmi le password (in sicurezza)",
                  "• <b>WhatsApp</b> (cifrato end-to-end) \xb7 messaggio diretto<br/>"
                  "• <b>Signal</b> / <b>Telegram</b> chat segreta<br/>"
                  "• <b>Bitwarden Send</b> (link che scade in 24h)<br/>"
                  "<b>MAI</b> email normale.<br/>"
                  "Quando ho configurato tutto: <b>cambia le password</b>.",
                  GREEN))

    s.append(Spacer(1, 0.3 * cm))
    s.append(Paragraph("Dopo che mi mandi tutto", H2))
    s.append(bul([
        "<b>~1 settimana</b> per configurare e fare prove.",
        "Ti mando <b>chiamate di prova</b> da ascoltare.",
        "Si va in produzione <b>solo quando dici ok</b>.",
    ]))

    s.append(Spacer(1, 0.3 * cm))
    s.append(info(
        "<b>Bloccato? Domanda \"stupida\"?</b><br/>"
        "Matteo Ferrillo \xb7 Altalogik \xb7 matteoferrillo@gmail.com<br/>"
        "Rispondo in giornata.", BRAND))

    s.append(Spacer(1, 0.4 * cm))
    s.append(Paragraph(
        "Altalogik \xb7 Advanced Technology &amp; AI Engineering \xb7 we provide solutions.",
        SMALL))

    doc.build(s, onFirstPage=header_footer, onLaterPages=header_footer)
    print(f"OK: {OUTPUT}")


if __name__ == "__main__":
    build()
