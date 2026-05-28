"""
Guida cliente Luzzi - versione con testo del cliente + screenshot reali.

Rispetta il testo che il cliente (utente Matteo) ha gia rielaborato a mano
nella versione precedente del PDF. Migliora la formattazione (header
brand, layout Calendar, no pagine bianche, numerazione) e aggiunge
Google come 5o account.

Screenshot Twilio/ElevenLabs/Anthropic estratti dal PDF del cliente:
  assets_guida/shot_twilio.png
  assets_guida/shot_elevenlabs.png
  assets_guida/shot_anthropic.png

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
    "google":     os.path.join(ASSETS, "google_256.png"),
    "calendar":   os.path.join(ASSETS, "google_calendar.png"),
}
SHOT = {
    "twilio":     os.path.join(ASSETS, "shot_twilio.png"),
    "elevenlabs": os.path.join(ASSETS, "shot_elevenlabs.png"),
    "anthropic":  os.path.join(ASSETS, "shot_anthropic.png"),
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
CAP = ParagraphStyle("CAP", parent=P, fontSize=9, leading=12, textColor=GREY2,
                     alignment=TA_CENTER, spaceBefore=3)


def header_footer(canv, doc):
    canv.saveState()
    canv.setStrokeColor(LIGHT); canv.setLineWidth(0.5)
    canv.line(2 * cm, A4[1] - 1.5 * cm, A4[0] - 2 * cm, A4[1] - 1.5 * cm)
    # Brand bold + separator + tagline regular, con spaziatura corretta
    canv.setFont("Helvetica-Bold", 8); canv.setFillColor(GREY)
    brand = "ALTALOGIK"
    canv.drawString(2 * cm, A4[1] - 1.2 * cm, brand)
    w = canv.stringWidth(brand, "Helvetica-Bold", 8)
    canv.setFont("Helvetica", 8)
    canv.drawString(2 * cm + w + 6, A4[1] - 1.2 * cm,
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


def num(items, start=1):
    return ListFlowable(
        [ListItem(Paragraph(t, STEP), leftIndent=16, value=i + start) for i, t in enumerate(items)],
        bulletType="1", bulletColor=BRAND, leftIndent=22,
        bulletFontName="Helvetica-Bold", bulletFontSize=10.5, start=start,
    )


def bul(items, color=BRAND):
    return ListFlowable(
        [ListItem(Paragraph(t, STEP), leftIndent=10, value="•") for t in items],
        bulletType="bullet", bulletColor=color, leftIndent=16, bulletFontSize=10,
    )


def consegna(items):
    body = "<br/>".join([f"• {x}" for x in items])
    return card("Quando hai finito mandami:", body, GREEN)


def section_with_logo(eyebrow, title_text, logo_key, subtitle=None):
    try:
        img = Image(LOGO[logo_key], width=1.5 * cm, height=1.5 * cm)
    except Exception:
        img = Paragraph("", P)
    right = [Paragraph(eyebrow, EYE), Paragraph(title_text, H1)]
    if subtitle:
        right.append(Paragraph(subtitle, SMALL))
    t = Table([[img, right]], colWidths=[2.2 * cm, A4[0] - 4 * cm - 2.2 * cm])
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def screenshot(key, max_w_cm=16, max_h_cm=9):
    """Inserisce uno screenshot reale, scalato per stare nei limiti dati,
    mantenendo l'aspect ratio."""
    import PIL.Image
    p = SHOT[key]
    with PIL.Image.open(p) as im:
        iw, ih = im.size
    # scale to fit box
    ratio = min(max_w_cm * cm / iw, max_h_cm * cm / ih)
    w = iw * ratio
    h = ih * ratio
    img = Image(p, width=w, height=h)
    img.hAlign = "CENTER"
    return img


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

    # ============================================================
    # PAGINA 1 - COPERTINA  (testo del cliente, no index, no legenda)
    # ============================================================
    s.append(Spacer(1, 1.2 * cm))
    s.append(Paragraph("PER GIUSEPPE LUZZI \xb7 LGT SOLUTION", EYE))
    s.append(Paragraph("Cosa devi mandarmi", TITLE))
    s.append(Paragraph(
        "Lista di azioni da fare, in ordine. Niente discorsi. "
        "Per ogni passo: cosa cliccare, dove guardare, cosa annotare.", SUBTITLE))

    s.append(card("Le 5 cose, in fila",
                  "<b>1.</b> Registrare la tua voce (5-10 min).<br/>"
                  "<b>2.</b> Aprire 5 account: Twilio, ElevenLabs, Anthropic, Resend, Google.<br/>"
                  "<b>3.</b> Lista clienti in Excel (4 colonne).<br/>"
                  "<b>4.</b> Numero di emergenza per il trasferimento chiamata.<br/>"
                  "<b>5.</b> Un clic per autorizzare Google Calendar.",
                  BRAND))

    s.append(Spacer(1, 0.4 * cm))
    s.append(Paragraph("Regole valide per tutto", H2))
    s.append(bul([
        "Stessa <b>email aziendale</b> sui 4 siti commerciali (Twilio, ElevenLabs, Anthropic, Resend). Per Google serve un Gmail dedicato.",
        "<b>Carta aziendale</b> sempre a portata di mano.",
        "Per ogni sito annota su un foglio: <b>nome sito \xb7 email \xb7 password</b>.",
        "Password me le mandi via <b>WhatsApp</b>.",
    ]))

    # ============================================================
    # PAGINA 2 - PARTE 1 VOCE  (identica a quella del cliente)
    # ============================================================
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

    # ============================================================
    # PAGINA 3 - PARTE 2 INTRO  (5 account ora, con Google)
    # ============================================================
    s.append(PageBreak())
    s.append(Paragraph("PARTE 2", EYE))
    s.append(Paragraph("I 5 account", H1))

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
        [Image(LOGO["google"], width=0.9*cm, height=0.9*cm),
         Paragraph("<b>Google</b>", P),
         Paragraph("l'agenda - calendario condiviso per gli appuntamenti", P)],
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
    s.append(Paragraph("Cosa fai (sempre questi 4 passi su tutte le piattaforme)", H2))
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
                  "Resend: gratis fino a 3.000 email/mese  \xb7  "
                  "Google: gratis.",
                  BRAND))

    # ============================================================
    # PAGINA 4 - PARTE 2.1 TWILIO  (testo del cliente + screenshot reale)
    # ============================================================
    s.append(PageBreak())
    s.append(section_with_logo("PARTE 2.1", "Twilio - il telefono",
                               "twilio",
                               "Apri questo per primo: richiede verifica del documento."))

    s.append(Paragraph("Azioni", H2))
    s.append(num([
        "Vai su <b>twilio.com</b>.",
        "Clicca <b>Start for free</b>",
        "Compila: <b>nome</b>, <b>cognome</b>, <b>email aziendale</b>, <b>password</b>.",
        "<b>Annota email + password</b> sul foglio",
        "Conferma email (clicca il link arrivato in casella).",
        "Inserisci <b>numero cellulare</b> (con +39).",
        "Inserisci il <b>codice SMS</b> ricevuto.",
        "Risposte al questionario iniziale: <i>Voice / Make outbound calls / "
        "Italian / Business</i>. Salta se puoi.",
    ]))

    s.append(Spacer(1, 0.2 * cm))
    s.append(screenshot("twilio", max_w_cm=16, max_h_cm=8))
    s.append(Paragraph("Schermata Twilio dopo il primo accesso.", CAP))

    s.append(Spacer(1, 0.2 * cm))
    s.append(num([
        "Cerca <b>Upgrade</b> o menu <b>Admin → Billing</b>.",
        "Inserisci <b>carta aziendale</b> + dati LGT Solution.",
        "Carica <b>20 $</b> di credito iniziale",
    ], start=9))

    s.append(Spacer(1, 0.2 * cm))
    s.append(consegna([
        "<b>Email</b> usata su twilio.com",
        "<b>Password</b> scelta",
    ]))

    # ============================================================
    # PAGINA 5 - PARTE 2.2 ELEVENLABS
    # ============================================================
    s.append(PageBreak())
    s.append(section_with_logo("PARTE 2.2", "ElevenLabs - la voce",
                               "elevenlabs",
                               "Clona la tua voce. ATTENZIONE: serve piano a pagamento."))

    s.append(card("Attenzione - NO piano gratis",
                  "Il piano <b>Free</b> non clona le voci. Devi prendere "
                  "il piano <b>Creator</b> (~22 $/mese).", SUN))

    s.append(Paragraph("Azioni", H2))
    s.append(num([
        "Vai su <b>elevenlabs.io</b>.",
        "Clicca <b>Sign up</b> in alto a destra.",
        "Email aziendale (stessa di Twilio) + password forte. <b>Annota.</b>",
        "Conferma email.",
    ]))

    s.append(Spacer(1, 0.2 * cm))
    s.append(screenshot("elevenlabs", max_w_cm=16, max_h_cm=8.5))
    s.append(Paragraph("Schermata ElevenLabs: cliccare l'icona profilo in alto a destra → Subscription.", CAP))

    s.append(Spacer(1, 0.2 * cm))
    s.append(num([
        "In alto a destra: <b>icona profilo → Subscription</b>.",
        "Scegli il piano <b>Creator</b> (~22 $).",
        "Inserisci <b>carta aziendale</b> + dati LGT Solution.",
    ], start=5))

    s.append(Spacer(1, 0.2 * cm))
    s.append(consegna([
        "<b>Email</b> usata su elevenlabs.io",
        "<b>Password</b> scelta",
        "Conferma: <b>'ho preso il piano Creator'</b>",
    ]))

    # ============================================================
    # PAGINA 6 - PARTE 2.3 ANTHROPIC
    # ============================================================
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

    s.append(Spacer(1, 0.2 * cm))
    s.append(screenshot("anthropic", max_w_cm=14, max_h_cm=10))
    s.append(Paragraph("Console Anthropic: in basso a sinistra il pulsante \"Aggiungi fondi\".", CAP))

    s.append(Spacer(1, 0.2 * cm))
    s.append(num([
        "In basso a sinistra: clicca su <b>aggiungi fondi</b>",
        "Carta aziendale → <b>20 $</b>.",
    ], start=5))

    s.append(Spacer(1, 0.2 * cm))
    s.append(consegna([
        "<b>Email</b> usata su console.anthropic.com",
        "<b>Password</b> scelta",
        "Conferma: <b>'ho caricato 20 $ di credito'</b>",
    ]))

    # ============================================================
    # PAGINA 7 - PARTE 2.4 RESEND
    # ============================================================
    s.append(PageBreak())
    s.append(section_with_logo("PARTE 2.4", "Resend - le email",
                               "resend",
                               "Il pi\xf9 semplice. Il piano gratis basta per iniziare."))

    s.append(Paragraph("Azioni", H2))
    s.append(num([
        "Vai su <b>resend.com</b>.",
        "Clicca <b>get started</b> in alto a destra.",
        "Email aziendale + password forte. <b>Annota.</b>",
        "Conferma email.",
        "Se ti chiede carta: <b>carta aziendale</b>. Se non te la chiede: salta.",
    ]))

    s.append(Spacer(1, 0.2 * cm))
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

    # ============================================================
    # PAGINA 8 - PARTE 2.5 GOOGLE  (NUOVA)
    # ============================================================
    s.append(PageBreak())
    s.append(section_with_logo("PARTE 2.5", "Google - l'agenda",
                               "google",
                               "Account Gmail dedicato a LGT Solution. Serve per il calendario degli appuntamenti."))

    s.append(card("Importante",
                  "<b>NON</b> usare il tuo Gmail personale. Crea un account "
                  "<b>nuovo</b>, dedicato a LGT Solution (es. "
                  "<i>lgt.solution.appuntamenti@gmail.com</i>). "
                  "Cos\xec gli appuntamenti restano separati dalle tue cose "
                  "personali.", SUN))

    s.append(Paragraph("Azioni", H2))
    s.append(num([
        "Vai su <b>accounts.google.com</b>.",
        "Clicca <b>Crea account</b> → <b>Per uso personale</b>.",
        "Compila: <b>nome</b>, <b>cognome</b>, data di nascita, genere.",
        "Scegli un <b>indirizzo Gmail</b> dedicato (es. "
        "<i>lgt.solution@gmail.com</i>) e una <b>password forte</b>. "
        "<b>Annota.</b>",
        "Inserisci <b>numero cellulare</b> per il recupero (consigliato).",
        "Accetta i termini e crea l'account.",
        "Apri <b>calendar.google.com</b> e accedi col nuovo account: "
        "verifica che si apra senza errori. Cos\xec sai che il calendario \xe8 attivo.",
    ]))

    s.append(Spacer(1, 0.2 * cm))
    s.append(consegna([
        "<b>Indirizzo Gmail</b> creato (es. lgt.solution@gmail.com)",
        "<b>Password</b> scelta",
    ]))

    s.append(Spacer(1, 0.2 * cm))
    s.append(info(
        "Niente carta di credito: Gmail \xe8 gratis. La configurazione di "
        "Google Cloud (chiavi API per il calendario) la faccio io a partire "
        "da questo account.", BLUE))

    # ============================================================
    # PAGINA 9 - PARTE 3 LISTA CLIENTI
    # ============================================================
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
    s.append(Paragraph("Esempio: cos\xec deve apparire il file aperto in Excel.", CAP))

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

    # ============================================================
    # PAGINA 10 - PARTE 4 EMERGENZA + PARTE 5 CALENDAR
    # ============================================================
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

    # ============================================================
    # PAGINA 11 - PARTE 5 GOOGLE CALENDAR
    # ============================================================
    s.append(PageBreak())
    s.append(section_with_logo("PARTE 5", "Google Calendar", "calendar",
                               "Un clic per autorizzare. Quando l'agente fissa appuntamenti, te li scrive in agenda."))

    s.append(info(
        "<b>Prerequisiti</b><br/>"
        "Le tue credenziali admin (<i>admin@lgt.it</i> / password).<br/>"
        "Tutto nella tua dashboard (il link e le credenziali le hai su WhatsApp).",
        BLUE))

    s.append(Paragraph("Azioni", H2))
    s.append(num([
        "Apri <b>dashboard-production-9163.up.railway.app</b>.",
        "Login con email + password admin.",
        "Nella home: vedi una card arancione 'Google Calendar non collegato'. "
        "Clicca <b>Collega Google Calendar</b>.",
        "Si apre Google: scegli l'account Google con il tuo calendario di lavoro "
        "(il Gmail creato alla Parte 2.5).",
        "Schermata consenso → verifica chieda solo <b>Calendar</b> → "
        "clicca <b>Consenti</b>.",
        "Torni in dashboard: la card diventa <b>verde</b>, scritta "
        "'Google Calendar collegato'. <b>Fatto.</b>",
    ]))

    s.append(Spacer(1, 0.2 * cm))
    s.append(card("Se Google mostra 'App non verificata'",
                  "\xc8 normale per app sviluppate su misura. "
                  "Clicca <b>Avanzate</b> → <b>Vai a LGT Solution (non sicuro)</b>. "
                  "Se non te la senti, mandami uno screenshot.", SUN))

    s.append(Spacer(1, 0.2 * cm))
    s.append(consegna([
        "Screenshot della card <b>verde</b> 'Google Calendar collegato'",
    ]))

    doc.build(s, onFirstPage=header_footer, onLaterPages=header_footer)
    print(f"OK: {OUTPUT}")


if __name__ == "__main__":
    build()
