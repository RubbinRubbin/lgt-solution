"""
PDF cortissimo e semplice per Giuseppe Luzzi.
Solo: a che punto siamo + cosa deve fare LUI. Niente tecnicismi.
"""

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, ListFlowable,
    ListItem, KeepTogether, PageBreak
)

OUTPUT = r"C:\Users\rubbi\Desktop\LAVORO\ATTUALE\AI\PROGETTI TROTTA\Luzzi\Stato Lavori Luzzi.pdf"

INK   = colors.HexColor("#0F1115")
GREY  = colors.HexColor("#4A4F5A")
LIGHT = colors.HexColor("#E5E7EB")
PAPER = colors.HexColor("#FAFAF7")
BRAND = colors.HexColor("#1FB89F")
SUN   = colors.HexColor("#E5A937")
GREEN = colors.HexColor("#2C9F6B")

styles = getSampleStyleSheet()

H1 = ParagraphStyle("H1", parent=styles["Heading1"], fontName="Helvetica-Bold",
                    fontSize=19, leading=23, textColor=INK, spaceBefore=4, spaceAfter=7)
H2 = ParagraphStyle("H2", parent=styles["Heading2"], fontName="Helvetica-Bold",
                    fontSize=13, leading=17, textColor=INK, spaceBefore=10, spaceAfter=5)
P = ParagraphStyle("P", parent=styles["BodyText"], fontName="Helvetica",
                   fontSize=11, leading=15.5, textColor=GREY, spaceAfter=4, alignment=TA_LEFT)
STEP = ParagraphStyle("STEP", parent=P, fontSize=11, leading=15, spaceAfter=3)
EYE = ParagraphStyle("EYE", parent=styles["BodyText"], fontName="Helvetica-Bold",
                     fontSize=9, leading=12, textColor=BRAND, spaceAfter=4)


def header_footer(canv, doc):
    canv.saveState()
    canv.setStrokeColor(LIGHT)
    canv.setLineWidth(0.5)
    canv.line(2 * cm, A4[1] - 1.5 * cm, A4[0] - 2 * cm, A4[1] - 1.5 * cm)
    canv.setFont("Helvetica-Bold", 8)
    canv.setFillColor(GREY)
    canv.drawString(2 * cm, A4[1] - 1.2 * cm, "ALTALOGIK")
    canv.setFont("Helvetica", 8)
    canv.drawString(3.4 * cm, A4[1] - 1.2 * cm, "·  LGT Solution — Stato lavori")
    canv.line(2 * cm, 1.5 * cm, A4[0] - 2 * cm, 1.5 * cm)
    canv.setFont("Helvetica", 8)
    canv.setFillColor(GREY)
    canv.drawString(2 * cm, 1.05 * cm, "Altalogik · we provide solutions.")
    canv.drawRightString(A4[0] - 2 * cm, 1.05 * cm, f"Pag. {doc.page}")
    canv.restoreState()


def card(title, body, color=BRAND):
    t = Table([[Paragraph(f'<font color="white"><b>{title}</b></font>', P)],
               [Paragraph(body, P)]], colWidths=[A4[0] - 4 * cm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), color),
        ("BACKGROUND", (0, 1), (-1, 1), PAPER),
        ("BOX", (0, 0), (-1, -1), 0.6, color),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    return t


def numbered(items):
    return ListFlowable(
        [ListItem(Paragraph(t, STEP), leftIndent=16, value=i + 1)
         for i, t in enumerate(items)],
        bulletType="1", bulletColor=BRAND, leftIndent=22,
        bulletFontName="Helvetica-Bold", bulletFontSize=12,
    )


def bullets(items):
    return ListFlowable(
        [ListItem(Paragraph(t, STEP), leftIndent=12, value="•") for t in items],
        bulletType="bullet", bulletColor=BRAND, leftIndent=18, bulletFontSize=10,
    )


ACC = ParagraphStyle("ACC", parent=H2, fontName="Helvetica-Bold",
                     fontSize=12.5, leading=16, spaceBefore=9, spaceAfter=3)
NOTE = ParagraphStyle("NOTE", parent=P, fontSize=10, leading=14,
                      textColor=GREY, spaceBefore=3, spaceAfter=2)


def account_block(num, name, role, steps, note=None):
    flow = [Paragraph(
        f'<font color="#1FB89F"><b>{num} · {name}</b></font>'
        f'  <font color="#4A4F5A">— {role}</font>', ACC)]
    flow.append(numbered(steps))
    if note:
        flow.append(Paragraph(f'<i>{note}</i>', NOTE))
    return KeepTogether(flow)


def build():
    doc = SimpleDocTemplate(
        OUTPUT, pagesize=A4,
        leftMargin=2 * cm, rightMargin=2 * cm,
        topMargin=2 * cm, bottomMargin=1.9 * cm,
        title="LGT Solution — Stato lavori", author="Altalogik",
    )
    s = []

    s.append(Paragraph("PER GIUSEPPE LUZZI · LGT SOLUTION", EYE))
    s.append(Paragraph("Stato lavori — cosa manca", H1))

    s.append(card(
        "In una riga",
        "Il programma è <b>finito e funziona</b>. È online ed è tuo. "
        "Adesso è in prova. Per farlo chiamare i clienti veri mancano "
        "<b>solo le cose qui sotto</b>: le fai tu, in autonomia, "
        "con i tuoi tempi.",
        BRAND,
    ))

    s.append(Paragraph("Cosa devi fare tu (in ordine)", H2))
    s.append(Paragraph(
        "Niente di tecnico. Alla parte tecnica pensiamo noi. Da te servono "
        "queste cose, che fai da solo:", P))
    s.append(numbered([
        "<b>Registrare la tua voce.</b> Bastano pochi minuti. In una stanza "
        "silenziosa, col telefono o un microfono, ti registri mentre leggi a "
        "voce alta <b>un testo qualsiasi</b> (una pagina di un libro, un "
        "articolo), con calma e naturale. <b>Nessun copione preparato da "
        "noi.</b> Serve solo la <b>tua</b> voce pulita: l'agente al telefono "
        "parlerà con la tua voce, non con una voce finta.",

        "<b>Aprire 4 account online: Twilio, ElevenLabs, Anthropic, Resend.</b> "
        "Sono i 4 \"motori\" del sistema (telefono, voce, intelligenza, email). "
        "Come si fa è spiegato <b>passo-passo nell'ultima pagina</b> — è "
        "facile: ti registri, metti la carta aziendale, mi mandi le password. "
        "Restano <b>intestati a te</b> e paghi solo quello che usi.",

        "<b>Darci una lista di nomi da chiamare.</b> Un file Excel con: nome, "
        "numero di telefono, e <b>chi te l'ha segnalato</b> (il referente).",

        "<b>Dirci un numero di telefono \"di emergenza\".</b> Quando un cliente "
        "vuole parlare con una persona vera, la chiamata passa lì. Può essere "
        "il tuo cellulare.",

        "<b>Autorizzare Google Calendar.</b> Un solo clic per dare il "
        "permesso. Serve per vederti gli appuntamenti in agenda.",
    ]))

    s.append(Paragraph("Cosa NON devi fare", H2))
    s.append(bullets([
        "Niente programmazione, niente installazioni, niente configurazioni.",
        "Niente videochiamate né incontri: fai tutto da solo, con i tuoi tempi.",
        "Non devi capire come funziona dentro: è già scritto, testato e "
        "online — alla parte tecnica pensiamo noi.",
    ]))

    s.append(card(
        "Il prossimo passo",
        "Quando hai pronte queste cose, mandamele. Da lì, in circa "
        "<b>una settimana</b>, l'agente comincia a chiamare i clienti veri — "
        "con la tua voce. Prima del via ti mando qualche chiamata di prova da "
        "ascoltare con calma: si parte solo quando sei contento al 100%.",
        SUN,
    ))

    # ---- Pagina 2: guida passo-passo ai 4 account ----
    s.append(PageBreak())

    s.append(Paragraph("APPENDICE · ISTRUZIONI PER IL PUNTO 2", EYE))
    s.append(Paragraph("I 4 account — guida passo-passo", H1))
    s.append(Paragraph(
        "È la cosa più \"tecnica\" che ti chiedo, ma è davvero facile: per "
        "ognuno dei 4 siti fai sempre <b>le stesse cose</b> — ti registri, "
        "metti la carta aziendale, mi mandi email e password. <b>Tutto il "
        "resto</b> (chiavi, numeri, configurazioni) <b>lo faccio io</b>: tu "
        "non devi capire né toccare nient'altro.", P))

    s.append(card(
        "Regole d'oro (valgono per tutti e 4)",
        "• Usa <b>sempre la stessa email aziendale</b> su tutti e 4 i siti.<br/>"
        "• Per ogni sito scrivi su un foglio: <b>nome sito · email · "
        "password</b>.<br/>"
        "• Quando li hai aperti tutti e 4, mandami <b>un unico messaggio</b> "
        "con i 4 blocchi email+password.<br/>"
        "• Se un sito ti chiede cose tecniche che non capisci: <b>non "
        "indovinare</b>, fermati e scrivimi.<br/>"
        "• Mandami le password in un <b>messaggio privato</b>; quando ho "
        "finito la configurazione potrai cambiarle.",
        BRAND,
    ))

    s.append(account_block(
        "1", "TWILIO", "telefono: da qui partono le chiamate ai clienti",
        [
            "Vai su <b>twilio.com</b> e clicca <b>Sign up</b> (in alto a destra).",
            "Registrati con la tua <b>email aziendale</b> e scegli una "
            "password. <b>Segna email e password su un foglio.</b>",
            "Conferma l'email (clicca il link che ti arriva) e il numero di "
            "cellulare (codice via SMS).",
            "Se ti fa domande su \"cosa vuoi fare\", rispondi a caso o salta: "
            "non conta nulla.",
            "Cerca <b>Upgrade</b> (o <b>Billing</b>) e inserisci la <b>carta "
            "aziendale</b>. Senza carta il sistema non può chiamare.",
            "<b>Fatto. Mandami email e password.</b> Numero di telefono e "
            "configurazione li faccio io.",
        ],
    ))

    s.append(account_block(
        "2", "ELEVENLABS", "voce: fa parlare l'agente con la tua voce",
        [
            "Vai su <b>elevenlabs.io</b> e clicca <b>Sign up</b>.",
            "Registrati con la <b>stessa email aziendale</b> e una password. "
            "<b>Segnatele.</b>",
            "Conferma l'email.",
            "Scegli un <b>piano a pagamento</b> e inserisci la carta "
            "aziendale. <b>Non</b> il piano gratuito: quello non clona la voce.",
            "Se non sai quale piano scegliere, <b>fermati e scrivimi prima di "
            "pagare</b>.",
            "<b>Fatto. Mandami email e password.</b>",
        ],
    ))

    s.append(account_block(
        "3", "ANTHROPIC", "intelligenza: scrive i riassunti e legge le bollette",
        [
            "Vai su <b>console.anthropic.com</b> e clicca <b>Sign up</b>.",
            "Registrati con la <b>stessa email aziendale</b> e una password. "
            "<b>Segnatele.</b>",
            "Conferma l'email.",
            "Entra in <b>Billing</b>, inserisci la carta aziendale e carica un "
            "piccolo credito (bastano ~20 $ per iniziare).",
            "<b>Fatto. Mandami email e password.</b>",
        ],
    ))

    s.append(account_block(
        "4", "RESEND", "email: invia ai clienti i solleciti delle bollette",
        [
            "Vai su <b>resend.com</b> e clicca <b>Sign up</b>.",
            "Registrati con la <b>stessa email aziendale</b> e una password. "
            "<b>Segnatele.</b>",
            "Conferma l'email.",
            "Se ti chiede una carta, inserisci la <b>carta aziendale</b>.",
            "<b>Fatto. Mandami email e password.</b> La parte del dominio la "
            "configuro io.",
        ],
    ))

    s.append(Spacer(1, 0.4 * cm))
    s.append(Paragraph(
        "Ricapitolando: 4 siti, sempre gli stessi 4-6 passi, e mi mandi "
        "<b>email + password</b> di ognuno. Niente di tecnico tocca a te.",
        ParagraphStyle("recap", parent=P, fontName="Helvetica-Bold",
                       textColor=INK)))

    s.append(Spacer(1, 0.4 * cm))
    s.append(Paragraph("Altalogik · Advanced Technology &amp; AI Engineering",
                       ParagraphStyle("end", parent=P, fontSize=9, textColor=GREY)))

    doc.build(s, onFirstPage=header_footer, onLaterPages=header_footer)
    print(f"OK: {OUTPUT}")


if __name__ == "__main__":
    build()
