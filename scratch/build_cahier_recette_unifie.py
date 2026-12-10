# -*- coding: utf-8 -*-
"""
Générateur du Cahier de Recette officiel de la Billetterie Unifiée NGSER (Stade & Événements)
Couvre l'intégralité des 11 modules fonctionnels et des 23 scénarios de test (83 cas de test).
Génère le document Word (.docx) ainsi que la documentation Markdown (.md).
"""

import os
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DOWNLOADS = r"C:\Users\PC-NGSER\Downloads\Cahier_de_Recette_Billetterie_Unifiee_NGSER.docx"
OUT_DOCS = os.path.join(BASE_DIR, "docs", "Cahier_de_Recette_Billetterie_Unifiee_NGSER.docx")
OUT_MD = os.path.join(BASE_DIR, "docs", "CAHIER_DE_RECETTE.md")
OUT_ARTIFACT = r"C:\Users\PC-NGSER\.gemini\antigravity\brain\81e3e983-dbbd-449f-aa28-7446afa0c073\cahier_de_recette.md"

NAVY = RGBColor(0x1E, 0x3A, 0x8A)
SLATE = RGBColor(0x33, 0x41, 0x55)
RED = RGBColor(0xB9, 0x1C, 0x1C)
DARK_NAVY = RGBColor(0x0F, 0x17, 0x2A)

B = "BLOQUANT"
N = "NON BLOQUANT"

HEADER_FILL = "1E3A8A"
DARK_FILL = "0F172A"
TABLE_STYLE = "Table Grid"

MODULE_CLIENT = "MODULE 1 : CLIENT"
MODULE_CATALOGUE = "MODULE 2 : CATALOGUE MATCHS & ÉVÉNEMENTS"
MODULE_BILLETTERIE = "MODULE 3 : BILLETTERIE — SÉLECTION DES BILLETS"
MODULE_PANIER = "MODULE 4 : PANIER"
MODULE_PAIEMENT = "MODULE 5 : PAIEMENT"
MODULE_BILLET = "MODULE 6 : BILLET ÉLECTRONIQUE"
MODULE_ESPACE_CLIENT = "MODULE 7 : ESPACE CLIENT"
MODULE_TRANSFERT = "MODULE 8 : TRANSFERT DE BILLET"
MODULE_CONTROLE_ACCES = "MODULE 9 : CONTRÔLE D'ACCÈS"
MODULE_BACK_OFFICE = "MODULE 10 : BACK OFFICE"
MODULE_SUPERVISION = "MODULE 11 : SUPERVISION TEMPS RÉEL"


def shade(cell, hex_color):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), hex_color)
    shd.set(qn("w:val"), "clear")
    tc_pr.append(shd)


def set_run(run, size=11, bold=False, color=None, name="Calibri"):
    run.font.name = name
    run._element.rPr.rFonts.set(qn("w:eastAsia"), name)
    run.font.size = Pt(size)
    run.bold = bold
    if color is not None:
        run.font.color.rgb = color


def p(doc, text, size=11, bold=False, color=None, space_after=6, space_before=0, align=None):
    para = doc.add_paragraph()
    para.paragraph_format.space_after = Pt(space_after)
    para.paragraph_format.space_before = Pt(space_before)
    para.paragraph_format.line_spacing = 1.08
    if align:
        para.alignment = align
    run = para.add_run(text)
    set_run(run, size, bold, color)
    return para


def bullets(doc, items):
    for item in items:
        para = doc.add_paragraph(style="List Bullet")
        para.paragraph_format.space_after = Pt(2)
        para.paragraph_format.space_before = Pt(0)
        run = para.add_run(item)
        set_run(run, 10.5)


def h(doc, text, level=1):
    para = doc.add_heading(text, level=level)
    for run in para.runs:
        run.font.color.rgb = NAVY
        run.font.name = "Calibri"
    return para


def cell_text(cell, text, size=8, bold=False, color=None, fill=None, align=None):
    cell.text = ""
    para = cell.paragraphs[0]
    para.paragraph_format.space_after = Pt(0)
    para.paragraph_format.space_before = Pt(0)
    if align:
        para.alignment = align
    run = para.add_run(text)
    set_run(run, size, bold, color or DARK_NAVY)
    if fill:
        shade(cell, fill)
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    mar = OxmlElement("w:tcMar")
    for edge, val in (("top", "50"), ("left", "80"), ("bottom", "50"), ("right", "80")):
        node = OxmlElement(f"w:{edge}")
        node.set(qn("w:w"), val)
        node.set(qn("w:type"), "dxa")
        mar.append(node)
    tc_pr.append(mar)


def set_widths(table, widths):
    table.autofit = False
    table.allow_autofit = False
    tbl = table._tbl
    tbl_pr = tbl.tblPr if tbl.tblPr is not None else OxmlElement("w:tblPr")
    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    total = sum(widths)
    tbl_w.set(qn("w:w"), str(int(total * 567)))
    tbl_w.set(qn("w:type"), "dxa")
    grid = tbl.find(qn("w:tblGrid"))
    if grid is not None:
        for i, child in enumerate(list(grid)):
            if i < len(widths):
                child.set(qn("w:w"), str(int(widths[i] * 567)))
    for row in table.rows:
        for i, cell in enumerate(row.cells):
            cell.width = Cm(widths[i])


def simple_table(doc, headers, rows, widths, header_fill=HEADER_FILL):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = TABLE_STYLE
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, header in enumerate(headers):
        cell_text(table.rows[0].cells[i], header, 8.5, True, RGBColor(255, 255, 255), header_fill)
    for r, row in enumerate(rows):
        fill = "F8FAFC" if r % 2 == 0 else "FFFFFF"
        for c, value in enumerate(row):
            cell_text(table.rows[r + 1].cells[c], str(value), 8, False, None, fill)
    set_widths(table, widths)
    doc.add_paragraph().paragraph_format.space_after = Pt(4)
    return table


HEADERS_TEST = [
    "ID",
    "DESCRIPTION DU TEST À RÉALISER",
    "RÉSULTATS ATTENDUS",
    "STATUT\n(OK/KO)",
    "CRITICITÉ\n(BLOQUANT/\nNON BLOQUANT)",
    "DATE DE\nCONSTAT",
    "DESCRIPTION DE\nL'ANOMALIE",
    "TYPE\n(ANOMALIE\nOU\nÉVOLUTION)",
]
WIDTHS_TEST = [1.0, 6.6, 7.0, 1.8, 2.4, 1.8, 3.8, 2.5]
FULL_WIDTH = sum(WIDTHS_TEST)
LABEL_FILL = "E2E8F0"


def test_table(doc, cases):
    """Fiche de test : les colonnes STATUT, CRITICITÉ, DATE, ANOMALIE et TYPE sont laissées vides pour le testeur."""
    rows = [[case[0], case[1], case[2], "", "", "", "", ""] for case in cases]
    simple_table(doc, HEADERS_TEST, rows, WIDTHS_TEST, HEADER_FILL)


def label_value_cell(cell, label, value, fill=None, inline=False):
    """Écrit « Label : » en gras suivi de la valeur (sur la même ligne ou à la ligne)."""
    cell.text = ""
    para = cell.paragraphs[0]
    para.paragraph_format.space_after = Pt(0)
    set_run(para.add_run(f"{label} : "), 9, True, NAVY)
    if inline:
        set_run(para.add_run(value), 9, False, DARK_NAVY)
    else:
        para2 = cell.add_paragraph()
        para2.paragraph_format.space_after = Pt(0)
        set_run(para2.add_run(value), 9, False, DARK_NAVY)
    if fill:
        shade(cell, fill)


def bullet_cell(cell, items, fill=None):
    """Remplit une cellule avec une liste à puces (●)."""
    cell.text = ""
    for i, item in enumerate(items):
        para = cell.paragraphs[0] if i == 0 else cell.add_paragraph()
        para.paragraph_format.space_after = Pt(1)
        set_run(para.add_run(f"●  {item}"), 9, False, DARK_NAVY)
    if fill:
        shade(cell, fill)


def scenario_doc(doc, code, name, module, but, prereqs, rules, cases):
    h(doc, f"{code}  {name}", 2)
    p(doc, "DESCRIPTION DU SCÉNARIO", 11, True, NAVY, 3)

    # Ligne 1 : Nom du scénario | Code du scénario ; Ligne 2 : Module ; Ligne 3 : But (fusionnées)
    half = FULL_WIDTH / 2
    meta = doc.add_table(rows=3, cols=2)
    meta.style = TABLE_STYLE
    meta.alignment = WD_TABLE_ALIGNMENT.CENTER
    label_value_cell(meta.rows[0].cells[0], "Nom du scénario", name)
    label_value_cell(meta.rows[0].cells[1], "Code du scénario", code)
    set_widths(meta, [half, half])
    module_cell = meta.rows[1].cells[0].merge(meta.rows[1].cells[1])
    label_value_cell(module_cell, "Module", module)
    but_cell = meta.rows[2].cells[0].merge(meta.rows[2].cells[1])
    label_value_cell(but_cell, "But ou objet du scénario", but, inline=True)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)

    # Prérequis : libellé à gauche, puces à droite
    prereq = doc.add_table(rows=1, cols=2)
    prereq.style = TABLE_STYLE
    prereq.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell_text(prereq.rows[0].cells[0], "Prérequis (Données nécessaires au scénario)", 9, True, NAVY, LABEL_FILL)
    bullet_cell(prereq.rows[0].cells[1], prereqs)
    set_widths(prereq, [6.0, FULL_WIDTH - 6.0])
    doc.add_paragraph().paragraph_format.space_after = Pt(2)

    p(doc, "RÈGLES DE GESTION (Ensemble des règles de gestion liées à ce scénario)", 11, True, NAVY, space_before=4, space_after=2)
    bullets(doc, rules)
    test_table(doc, cases)


# LISTE EXHAUSTIVE DES 23 SCÉNARIOS ET 83 CAS DE TEST
SCENARIOS_DATA = [
    # 5.1
    (
        "5.1",
        "Création de compte",
        MODULE_CLIENT,
        "Permettre à un visiteur de créer un compte client sur la plateforme unifiée de billetterie NGSER.",
        [
            "Accéder au portail de billetterie (desktop, tablette ou mobile)",
            "Disposer d'un numéro de téléphone mobile valide et joignable par SMS",
        ],
        [
            "Champs obligatoires : Prénom, Nom, Indicatif pays (+237 par défaut) + Numéro de téléphone mobile (identifiant principal du compte), Mot de passe, Confirmation du mot de passe, case « J'accepte les CGV et la Politique de confidentialité »",
            "Champs facultatifs : Adresse e-mail, case « Je souhaite recevoir les actualités et offres FECAFOOT/organisateurs »",
            "Mot de passe : 8 à 20 caractères, au moins une majuscule, une minuscule et un chiffre ou symbole",
            "Un code OTP à 6 chiffres est envoyé par SMS ; le lien « Renvoyer le code » est grisé et réactivé après 60 secondes",
            "La vérification du numéro par OTP est obligatoire (conditionne le transfert de billet et alimente la lutte anti-fraude)",
            "En cas d'inscription déclenchée depuis le panier, l'utilisateur reprend automatiquement le tunnel d'achat sans perte des billets sélectionnés",
        ],
        [
            ("1", "Depuis le header du portail non connecté, cliquer sur « Se connecter » puis sur le lien « Créer un compte ».", "Le formulaire de création de compte s'affiche avec l'ensemble des champs prévus : Prénom, Nom, Indicatif + Numéro de téléphone, E-mail (facultatif), Mot de passe (avec icône œil et pastilles de validation), Confirmation, case CGU/confidentialité, case actualités, bouton « Créer mon compte », lien « Annuler ».", B),
            ("2", "Soumettre le formulaire en laissant un champ obligatoire vide (ex. Nom) ou sans cocher la case CGU/confidentialité.", "Un message d'erreur bloquant s'affiche sous le(s) champ(s) concerné(s) ; le compte n'est pas créé et le bouton « Créer mon compte » reste inactif.", B),
            ("3", "Saisir un mot de passe ne respectant pas les règles de complexité (ex. 6 caractères sans chiffre).", "Les pastilles de validation restent inactives/rouges, un message explicite rappelle les règles de complexité, et la création est bloquée tant que le mot de passe n'est pas conforme.", B),
            ("4", "Renseigner tous les champs obligatoires avec des valeurs valides, cocher la case CGU, puis cliquer sur « Créer mon compte ».", "Un code OTP à 6 chiffres est envoyé par SMS au numéro renseigné ; l'écran de vérification s'affiche avec 6 cases de saisie, un bouton « Valider » et un lien « Renvoyer le code » grisé pendant 60 secondes.", B),
            ("5", "Saisir le code OTP reçu par SMS puis cliquer sur « Valider ».", "Un pop-up « Votre compte a été créé avec succès » s'affiche avec un bouton « Continuer » ; au clic, l'utilisateur atterrit sur son tableau de bord, ou reprend automatiquement l'étape du tunnel d'achat où il se trouvait sans perte des billets déjà sélectionnés.", B),
        ],
    ),
    # 5.2
    (
        "5.2",
        "Connexion",
        MODULE_CLIENT,
        "Permettre à un utilisateur enregistré de se connecter à son espace personnel sur la plateforme.",
        [
            "Disposer d'un compte créé et vérifié (téléphone ou e-mail + mot de passe)",
        ],
        [
            "L'identifiant de connexion peut être le téléphone ou l'e-mail",
            "Après 5 échecs consécutifs : temporisation progressive puis captcha demandé avant toute nouvelle tentative",
            "La session reste active 30 jours sur mobile (avec proposition d'activation du déverrouillage biométrique) et 24 heures sur le portail web",
        ],
        [
            ("1", "Cliquer sur « Se connecter », saisir un identifiant (téléphone ou e-mail) et un mot de passe valides, puis valider.", "L'utilisateur est redirigé vers la page d'accueil ou vers son espace personnel selon le point d'entrée.", B),
            ("2", "Saisir un identifiant ou un mot de passe incorrect.", "Le message « Identifiant ou mot de passe incorrect » s'affiche sous le formulaire.", B),
            ("3", "Enchaîner 5 tentatives de connexion échouées consécutives sur le même compte.", "Une temporisation progressive est appliquée puis un captcha est demandé avant toute nouvelle tentative de connexion.", B),
            ("4", "Se connecter avec succès sur mobile puis rouvrir l'application avant 30 jours ; se connecter sur le portail web et rester inactif plus de 24 heures.", "Sur mobile, la session reste active (avec proposition d'activer le déverrouillage biométrique) ; sur le web, la session expire après 24 heures d'inactivité et une reconnexion est demandée.", N),
        ],
    ),
    # 5.3
    (
        "5.3",
        "Mot de passe oublié",
        MODULE_CLIENT,
        "Permettre à un utilisateur de réinitialiser son mot de passe en cas d'oubli.",
        [
            "Disposer d'un compte créé avec un numéro de téléphone vérifié",
        ],
        [
            "La réinitialisation s'effectue par OTP envoyé par SMS au numéro de téléphone",
            "Le lien « Renvoyer le code » est temporisé 60 secondes",
            "Le nouveau mot de passe doit respecter les mêmes règles de complexité qu'à l'inscription (8-20 caractères, majuscule, minuscule, chiffre ou symbole)",
        ],
        [
            ("1", "Depuis l'écran de connexion, cliquer sur « Mot de passe oublié ? » et saisir un numéro de téléphone valide, puis cliquer sur « Envoyer le code ».", "Un code OTP à 6 chiffres est transmis par SMS ; l'écran de vérification s'affiche avec 6 cases de saisie, le bouton « Valider » et le lien « Renvoyer le code ».", B),
            ("2", "Saisir le code OTP reçu puis cliquer sur « Valider ».", "Le formulaire de réinitialisation s'affiche avec les champs « Nouveau mot de passe » et « Confirmer le mot de passe ».", B),
            ("3", "Saisir et confirmer un nouveau mot de passe conforme aux règles de complexité, puis cliquer sur « Réinitialiser ».", "Le message « Votre mot de passe a été réinitialisé avec succès » s'affiche et l'utilisateur est connecté automatiquement à son espace personnel.", B),
        ],
    ),
    # 5.4
    (
        "5.4",
        "Consultation du catalogue",
        MODULE_CATALOGUE,
        "Permettre à un visiteur, connecté ou non, de consulter le catalogue unifié des matchs et événements.",
        [
            "Accéder au portail (desktop, tablette ou mobile), avec ou sans compte",
        ],
        [
            "Le header comporte : logo, rubriques (Compétitions sportives, Événements, Matchs, Concerts & Spectacles, Infos pratiques), icône de recherche, icône de compte, sélecteur de langue FR/EN, panier avec compteur, bouton « Se connecter »",
            "Le bandeau principal (hero) met en avant en rotation un match phare et un événement culturel phare",
            "Un badge « Forte demande » ou « Dernières places » s'affiche lorsque le stock d'une catégorie passe sous un seuil configurable",
            "Si une file d'attente virtuelle est activée pour un événement à très forte demande, la salle d'attente s'affiche avant l'accès au choix des billets",
        ],
        [
            ("1", "Saisir l'URL du portail dans le navigateur et accéder à la page d'accueil sans être connecté.", "Le header complet s'affiche (logo, rubriques, recherche, compte, langue FR/EN, panier à 0, bouton « Se connecter ») ainsi que le bandeau principal en rotation automatique.", B),
            ("2", "Consulter la section « Matchs / Événements à venir » pour un événement en vente, un événement dont la vente n'est pas encore ouverte, et un événement complet.", "Le bouton « Acheter » s'affiche si la vente est ouverte ; l'état « Bientôt en vente » (avec date/heure d'ouverture) s'affiche sinon ; l'état « Complet » s'affiche pour un événement épuisé ; un badge « Forte demande »/« Dernières places » apparaît si le stock est sous le seuil configuré.", B),
            ("3", "Cliquer sur le bouton « Acheter » d'un événement pour lequel la file d'attente virtuelle est activée.", "La salle d'attente s'affiche au préalable avec la position dans la file et le temps estimé, avant redirection vers l'écran « Choix des billets ».", N),
        ],
    ),
    # 5.5
    (
        "5.5",
        "Recherche et filtrage",
        MODULE_CATALOGUE,
        "Permettre de retrouver rapidement un match ou un événement via la recherche ou les filtres.",
        [
            "Le catalogue contient au moins un match et un événement culturel actifs",
        ],
        [
            "Un même moteur de recherche interroge simultanément le catalogue sportif et le catalogue événementiel",
            "Filtres disponibles : texte libre, dates (Du/Au), Ville/Lieu, Catégorie, fourchette de prix (Min/Max en FCFA), tri (Date, Prix, Popularité)",
            "Les résultats s'affichent en temps réel sans rechargement de page",
        ],
        [
            ("1", "Ouvrir la barre de recherche et saisir un texte libre (nom d'équipe ou d'artiste).", "Les résultats correspondants s'affichent en temps réel, toutes verticales confondues (matchs et événements), avec le nombre total de résultats trouvés.", B),
            ("2", "Ouvrir le panneau de filtres, définir une plage de dates, une ville et une fourchette de prix, puis cliquer sur « Appliquer les filtres ».", "Les résultats correspondant aux critères s'affichent dans la zone de résultats sans recharger la page.", N),
            ("3", "Cliquer sur le lien « Réinitialiser » après avoir appliqué plusieurs filtres.", "L'ensemble des filtres est réinitialisé et le catalogue complet réapparaît.", N),
        ],
    ),
    # 5.6
    (
        "5.6",
        "Choix des billets — variante Stade",
        MODULE_BILLETTERIE,
        "Permettre à un client de sélectionner une catégorie ou une place sur le plan interactif d'un stade.",
        [
            "Un match est en vente avec des catégories, zones et tarifs paramétrés",
        ],
        [
            "Le tunnel d'achat suit un stepper : ① Choix des billets → ② Panier → ③ Paiement → ④ Confirmation",
            "La sélection zone/plan et catégorie/liste est synchronisée automatiquement",
            "Le sélecteur de quantité est plafonné par le plafond anti-revente paramétrable (ex. 4 billets par compte et par match)",
            "L'ajout au panier réserve les places avec décrément atomique du stock et démarre le compte à rebours de 10 minutes",
            "En cas de conflit de stock (place prise entre-temps), la plateforme propose automatiquement les meilleures places équivalentes disponibles",
        ],
        [
            ("1", "Accéder à l'écran « Choix des billets » d'un match depuis le catalogue.", "L'en-tête affiche équipes, compétition/journée, date, heure, stade et ville ; un bouton « Retour » ramène à la liste des matchs.", B),
            ("2", "Sélectionner une zone directement sur le plan interactif du stade.", "La catégorie correspondante est automatiquement sélectionnée dans le panneau gauche « Catégories de billets » (synchronisation plan/liste).", B),
            ("3", "Survoler une zone du plan interactif.", "Une infobulle affiche le nom de la zone, le prix et les places restantes par tranche (> 100, < 100, < 20).", N),
            ("4", "Tenter de sélectionner une quantité supérieure au plafond anti-revente paramétré (ex. 5 billets pour un plafond fixé à 4).", "Le sélecteur de quantité (− / +) est bloqué à la valeur du plafond configuré (4).", B),
            ("5", "Cliquer sur « Ajouter au panier » en conditions normales de disponibilité.", "Les places sont réservées, le stock est décrémenté de manière atomique et le compte à rebours de 10 minutes démarre.", B),
            ("6", "Cliquer sur « Ajouter au panier » alors qu'une place de la zone sélectionnée vient d'être achetée par un autre client (conflit de stock).", "Un pop-up de substitution s'affiche proposant automatiquement les meilleures places équivalentes disponibles.", B),
        ],
    ),
    # 5.7
    (
        "5.7",
        "Choix des billets — variante Événement générique",
        MODULE_BILLETTERIE,
        "Permettre à un client de sélectionner une catégorie de billet pour un événement culturel (numéroté ou en placement libre).",
        [
            "Un événement culturel est en vente avec ses catégories et tarifs paramétrés",
        ],
        [
            "Si placement numéroté : plan de salle interactif équivalent au plan de stade (zoom, survol, sélection synchronisée)",
            "Si placement libre : formulaire simplifié sans plan interactif (catégorie, prix, quantité, total)",
            "Le plafond anti-revente et la réservation atomique du stock s'appliquent de la même façon que pour la verticale stade",
        ],
        [
            ("1", "Accéder à l'écran « Choix des billets » d'un événement culturel à placement numéroté.", "Un plan de salle interactif équivalent au plan de stade est proposé, avec les mêmes interactions (zoom, survol avec infobulle, sélection synchronisée liste/plan).", B),
            ("2", "Accéder à l'écran « Choix des billets » d'un événement en placement libre (zone debout).", "Un formulaire simplifié s'affiche directement : catégorie sélectionnée, prix unitaire, sélecteur de quantité, total en FCFA, sans plan interactif.", B),
            ("3", "Renseigner une quantité dans le sélecteur (dans la limite du plafond anti-revente) puis cliquer sur « Ajouter au panier ».", "La réservation atomique du stock s'effectue et le compte à rebours de 10 minutes démarre, comme pour la verticale stade.", B),
        ],
    ),
    # 5.8
    (
        "5.8",
        "Gestion du panier",
        MODULE_PANIER,
        "Permettre au client de consulter, modifier et valider le contenu de son panier avant paiement.",
        [
            "Au moins un billet a été ajouté au panier",
        ],
        [
            "Le panier peut contenir plusieurs événements simultanément (matchs et événements culturels mélangés)",
            "Les frais de service (montant fixe et/ou pourcentage) apparaissent sur une ligne distincte avant le total ; aucun frais supplémentaire n'apparaît à l'étape de paiement",
            "Le compte à rebours d'expiration du panier reste visible en permanence (10 minutes par défaut)",
            "À expiration, les places sont automatiquement libérées et le panier est vidé",
            "Si l'utilisateur n'est pas connecté, il est invité à se connecter ou créer un compte, puis à nommer les porteurs de chaque billet",
        ],
        [
            ("1", "Ajouter au panier un billet de match puis un billet d'événement culturel dans la même session.", "Le panier affiche les deux lignes simultanément avec intitulé de l'événement, catégorie, zone/bloc/rangée/siège, prix unitaire et quantité.", B),
            ("2", "Modifier la quantité d'une ligne via le sélecteur (− / +), puis supprimer une autre ligne via l'icône « Supprimer ».", "Le total se recalcule automatiquement ; la ligne supprimée disparaît du panier et le stock correspondant est libéré.", B),
            ("3", "Observer la ligne des frais de service avant le total du panier.", "Les frais de service (montant fixe et/ou pourcentage paramétrés) s'affichent sur une ligne distincte, juste avant le total ; aucun frais supplémentaire n'apparaît à l'étape de paiement.", N),
            ("4", "Laisser le panier inactif jusqu'à expiration du compte à rebours (10 minutes).", "Les places sont automatiquement libérées, le panier est vidé et le message « Votre réservation a expiré, veuillez recommencer votre sélection » s'affiche avec un bouton « Retour au catalogue ».", B),
            ("5", "Accéder au panier sans être connecté puis cliquer sur « Passer au paiement ».", "Un encart invite à « Se connecter » ou « Créer un compte » ; un formulaire « Nommer les porteurs » est proposé pour chaque billet (Moi-même par défaut, ou Prénom/Nom/Téléphone du porteur).", B),
        ],
    ),
    # 5.9
    (
        "5.9",
        "Choix et exécution du paiement",
        MODULE_PAIEMENT,
        "Permettre au client de régler sa commande via mobile money ou carte bancaire.",
        [
            "Le panier contient au moins un billet valide et n'a pas expiré",
        ],
        [
            "4 moyens de paiement proposés : Orange Money, MTN MoMo, Carte Visa, Carte Mastercard",
            "Pour le mobile money : délai maximal de 90 secondes, un renvoi de la demande possible une fois",
            "Pour la carte bancaire : redirection vers la page sécurisée de l'acquéreur avec authentification 3-D Secure ; aucune donnée de carte saisie ni stockée sur la plateforme (conformité PCI DSS portée par le prestataire)",
            "Une réassurance sécurité (PCI DSS, Verified by Visa, Mastercard SecureCode) est affichée sous le formulaire",
        ],
        [
            ("1", "Accéder à l'écran de paiement depuis le panier.", "Le récapitulatif de commande complet (événement, places, sous-total, frais de service, TOTAL À PAYER) et le compte à rebours du panier sont visibles à gauche ; les 4 moyens de paiement sont proposés à droite.", B),
            ("2", "Sélectionner « Orange Money » ou « MTN MoMo », vérifier le numéro à débiter pré-rempli, puis cliquer sur « Confirmer le paiement ».", "Un écran d'attente s'affiche avec le message « Composez votre code secret sur votre téléphone pour confirmer » et un délai maximal de 90 secondes ; un lien « renvoyer » est disponible une fois.", B),
            ("3", "Sélectionner « Carte Visa » ou « Carte Mastercard ».", "Redirection vers la page de paiement sécurisée de l'acquéreur avec authentification 3-D Secure ; aucune donnée de carte n'est saisie ni stockée sur la plateforme.", B),
            ("4", "Observer le bloc de réassurance sous le formulaire de paiement.", "Le texte « Vos paiements sont 100 % sécurisés » s'affiche avec les logos PCI DSS, Verified by Visa et Mastercard SecureCode.", N),
        ],
    ),
    # 5.10
    (
        "5.10",
        "Gestion des échecs de paiement",
        MODULE_PAIEMENT,
        "Vérifier le comportement de la plateforme en cas d'échec de paiement et la traçabilité des tentatives.",
        [
            "Un paiement est en cours d'exécution (mobile money ou carte)",
        ],
        [
            "En cas d'échec, un message d'erreur explicite s'affiche avec un bouton « Réessayer » et un lien « Changer de moyen de paiement »",
            "Le panier est conservé tant qu'il n'est pas expiré",
            "Chaque tentative (réussie ou échouée) est journalisée avec référence interne, référence opérateur/banque, montant, statut et horodatage",
            "En cas de succès, passage automatique à l'écran de confirmation avec enregistrement de la référence pour réconciliation",
        ],
        [
            ("1", "Simuler un refus de paiement (solde insuffisant, refus banque, délai dépassé, ou authentification 3-D Secure échouée).", "Un message d'erreur explicite s'affiche (ex. « Le paiement a échoué : solde insuffisant. Veuillez réessayer ou choisir un autre moyen de paiement. ») avec un bouton « Réessayer » et un lien « Changer de moyen de paiement » ; le panier reste conservé tant qu'il n'est pas expiré.", B),
            ("2", "Consulter le journal des tentatives de paiement après un échec puis un succès sur la même commande.", "Chaque tentative (réussie ou échouée) est journalisée avec référence interne, référence opérateur/banque, montant, statut et horodatage.", N),
            ("3", "Effectuer un paiement réussi après un ou plusieurs échecs sur la même commande.", "Passage automatique à l'écran de confirmation (Module 6) ; la transaction est enregistrée avec sa référence opérateur/banque pour la réconciliation avec le partenaire monétique.", B),
        ],
    ),
    # 5.11
    (
        "5.11",
        "Confirmation et émission des billets",
        MODULE_BILLET,
        "Vérifier la confirmation de commande et l'émission automatique des billets électroniques après paiement.",
        [
            "Un paiement vient d'être validé avec succès",
        ],
        [
            "Chaque billet est émis avec un identifiant unique au format EVT-AAAA-XXXX-XXXX-XX et un QR code signé cryptographiquement",
            "Le QR code peut être régénéré dynamiquement à l'affichage tout en restant contrôlable hors ligne grâce à la signature",
            "Les billets sont envoyés automatiquement par e-mail (PDF A4, un fichier par billet) et/ou par SMS (lien sécurisé)",
            "Les billets sont disponibles immédiatement dans l'espace « Mes billets » (web et mobile)",
        ],
        [
            ("1", "Consulter l'écran de confirmation immédiatement après un paiement réussi.", "Le numéro de commande, le récapitulatif complet de la commande et le statut « Payé » (badge vert) s'affichent.", B),
            ("2", "Vérifier l'identifiant et le QR code d'un billet émis.", "L'identifiant unique respecte le format EVT-AAAA-XXXX-XXXX-XX ; le QR code est signé cryptographiquement et peut être régénéré dynamiquement à l'affichage.", B),
            ("3", "Vérifier la réception du ou des billets par e-mail et par SMS.", "Un e-mail est reçu avec une pièce jointe PDF imprimable au format A4 (un fichier par billet) ; un SMS est reçu avec un lien sécurisé de téléchargement ; les billets sont disponibles immédiatement dans « Mes billets » (web et mobile).", B),
            ("4", "Depuis l'écran de confirmation, tester les boutons « Voir mes billets », « Ajouter au Wallet », « Télécharger en PDF » et « Transférer un billet ».", "Chaque bouton déclenche l'action correspondante sans erreur.", N),
        ],
    ),
    # 5.12
    (
        "5.12",
        "Mes billets",
        MODULE_ESPACE_CLIENT,
        "Permettre au client de consulter et gérer l'ensemble de ses billets depuis son espace personnel.",
        [
            "Le client dispose d'au moins un billet actif, utilisé, expiré ou transféré",
        ],
        [
            "Les onglets à compteurs (Actifs, Utilisés, Expirés, Transférés) regroupent tous types d'événements confondus",
            "Chaque carte billet affiche date, intitulé, compétition/catégorie, heure, lieu, zone/bloc/rangée/siège, nombre de billets",
            "Le bouton « Afficher QR code » ouvre le billet en plein écran avec luminosité forcée au maximum",
        ],
        [
            ("1", "Accéder à l'écran « Mes billets » depuis le menu latéral de l'espace personnel.", "Les onglets à compteurs Actifs (n), Utilisés (n), Expirés (n), Transférés (n) s'affichent, tous types d'événements confondus (matchs et événements culturels mélangés).", B),
            ("2", "Consulter le détail d'une carte billet.", "La date (pastille jour/mois), l'intitulé de l'événement, la compétition ou catégorie, l'heure et le lieu, la zone/bloc/rangée/siège et le nombre de billets s'affichent, avec un bouton « Afficher QR code » et un menu d'actions.", B),
            ("3", "Cliquer sur « Afficher QR code » depuis une carte billet.", "Le billet s'ouvre en plein écran avec luminosité forcée au maximum, prêt à être scanné.", B),
        ],
    ),
    # 5.13
    (
        "5.13",
        "Commandes et paiements",
        MODULE_ESPACE_CLIENT,
        "Permettre au client de consulter l'historique de ses commandes et de ses transactions de paiement.",
        [
            "Le client a passé au moins une commande",
        ],
        [
            "L'écran « Commandes » liste référence, date, événement(s), montant, statut, lien « Voir le détail », bouton « Télécharger le justificatif »",
            "L'écran « Paiements » liste date, moyen de paiement utilisé, référence de transaction, montant et statut",
        ],
        [
            ("1", "Accéder à l'écran « Commandes » depuis l'espace personnel.", "Le tableau affiche, par ligne : référence de commande, date, événement(s), montant, statut (payée, remboursée, annulée), un lien « Voir le détail » et un bouton « Télécharger le justificatif ».", B),
            ("2", "Accéder à l'écran « Paiements » depuis l'espace personnel.", "Le tableau affiche, par ligne : date, moyen de paiement utilisé (Orange Money, MTN MoMo, Visa, Mastercard), référence de transaction, montant et statut.", B),
        ],
    ),
    # 5.14
    (
        "5.14",
        "Bénéficiaires, profil et paramètres",
        MODULE_ESPACE_CLIENT,
        "Permettre au client de gérer ses bénéficiaires enregistrés et les paramètres de son compte.",
        [
            "Le client dispose d'un compte actif",
        ],
        [
            "Un bénéficiaire enregistré (Prénom, Nom, Téléphone) accélère la saisie du destinataire lors d'un transfert de billet",
            "La modification du mot de passe requiert Ancien mot de passe, Nouveau mot de passe et Confirmation",
            "La suppression du compte affiche un écran de confirmation conforme à la réglementation locale de protection des données personnelles",
        ],
        [
            ("1", "Ajouter un bénéficiaire en renseignant Prénom, Nom et Numéro de téléphone, puis cliquer sur « Enregistrer ».", "Le bénéficiaire apparaît dans la liste avec les actions « Modifier » et « Supprimer », et est proposé automatiquement lors d'un transfert de billet.", N),
            ("2", "Modifier le mot de passe depuis l'écran « Profil / Paramètres » en renseignant Ancien mot de passe, Nouveau mot de passe et Confirmation.", "Le mot de passe est modifié avec succès si les règles de complexité sont respectées ; un message d'erreur s'affiche sinon.", B),
            ("3", "Cliquer sur le lien « Supprimer mon compte » depuis l'écran « Profil / Paramètres ».", "Un écran de confirmation s'affiche, rappelant les conséquences de la suppression, conforme à la réglementation locale de protection des données personnelles.", N),
        ],
    ),
    # 5.15
    (
        "5.15",
        "Transfert d'un billet à un proche",
        MODULE_TRANSFERT,
        "Permettre à un client de transférer un billet actif non scanné à un bénéficiaire.",
        [
            "Le client possède un billet actif non scanné, avant le coup d'envoi ou le début de l'événement",
        ],
        [
            "Un billet ne peut être transféré que s'il n'a pas encore été scanné et au plus tard jusqu'au coup d'envoi ou au début de l'événement (délai paramétrable)",
            "Si le destinataire n'a pas de compte, il reçoit un SMS avec un lien d'inscription rapide et le billet lui est automatiquement attribué à la création de son compte",
            "À la validation, l'ancien QR code est immédiatement révoqué et un nouveau QR code nominatif est généré pour le nouveau porteur",
            "Aucun transfert payant n'est autorisé sur la plateforme",
            "Limites anti-marché noir : nombre maximal de transferts par billet et par compte, avec alerte en cas de volume anormal",
        ],
        [
            ("1", "Depuis « Mes billets », sélectionner un billet actif non scanné et cliquer sur « Transférer ».", "Le formulaire de transfert s'affiche avec le choix entre un bénéficiaire enregistré (liste déroulante) ou un nouveau numéro (Indicatif + Téléphone, Prénom/Nom facultatifs).", B),
            ("2", "Tenter de transférer un billet déjà scanné, ou après le coup d'envoi/le début de l'événement.", "Le transfert est refusé ou indisponible pour ce billet.", B),
            ("3", "Transférer un billet à un numéro de téléphone ne correspondant à aucun compte existant.", "Le destinataire reçoit un SMS avec un lien d'inscription rapide (prénom, nom, mot de passe) ; le billet lui est automatiquement attribué à la création de son compte.", B),
            ("4", "Cocher la case « Je confirme le transfert » et cliquer sur « Confirmer le transfert ».", "L'ancien QR code est immédiatement révoqué, un nouveau QR code nominatif est généré au nom du destinataire, les deux parties reçoivent une notification (push/SMS/e-mail), et l'historique du transfert est conservé.", B),
            ("5", "Dépasser le nombre maximal de transferts autorisés pour un même billet ou pour un même compte.", "Le transfert supplémentaire est bloqué ; un volume de transferts anormal déclenche une alerte consultable dans le back office.", N),
        ],
    ),
    # 5.16
    (
        "5.16",
        "Connexion agent et scan",
        MODULE_CONTROLE_ACCES,
        "Permettre à un agent de contrôle de se connecter, sélectionner sa mission et scanner les billets à l'entrée.",
        [
            "L'agent dispose d'un identifiant et d'un mot de passe agent",
            "L'événement et les portes sont paramétrés",
        ],
        [
            "Après connexion, l'agent sélectionne l'événement et la porte affectée avant de démarrer le contrôle",
            "Le terminal télécharge en local la liste des billets valides de la porte/du site (mode hors ligne prêt)",
            "Un scan valide fait passer le billet au statut « Utilisé » et comptabilise l'entrée en temps réel pour la supervision",
        ],
        [
            ("1", "Se connecter à l'application de contrôle avec un identifiant et un mot de passe agent valides.", "La connexion réussit et le formulaire de sélection de mission (Événement + Porte affectée) s'affiche.", B),
            ("2", "Sélectionner un événement et une porte puis cliquer sur « Démarrer le contrôle ».", "Le terminal télécharge en local la liste des billets valides de la porte/du site (mode hors ligne prêt) ; l'écran de scan avec viseur caméra s'affiche.", B),
            ("3", "Scanner le QR code d'un billet valide présenté à la bonne porte, puis cliquer sur « Entrée autorisée ».", "Un écran vert plein « BILLET VALIDE » s'affiche avec le nom du porteur, la catégorie/zone/bloc/rangée/siège, l'identifiant du billet et l'heure du scan ; le billet passe au statut « Utilisé » et l'entrée est comptabilisée en temps réel (porte, minute).", B),
        ],
    ),
    # 5.17
    (
        "5.17",
        "Cas de refus au contrôle",
        MODULE_CONTROLE_ACCES,
        "Vérifier la gestion des différents cas de refus lors du scan d'un billet.",
        [
            "L'agent a démarré le contrôle sur une porte donnée",
        ],
        [
            "Chaque cas de refus (déjà utilisé, invalide/falsifié, mauvaise porte, annulé/remboursé, mauvais événement) affiche un écran rouge avec le motif explicite",
            "Tout incident de refus est journalisé (identifiant billet, motif, porte, agent, horodatage) et remonté en temps réel au centre de supervision",
        ],
        [
            ("1", "Scanner un billet ayant déjà été utilisé (scanné à une porte précédemment).", "Un écran rouge « BILLET DÉJÀ UTILISÉ » s'affiche avec l'heure et la porte du premier scan.", B),
            ("2", "Scanner un billet invalide ou falsifié (signature cryptographique non reconnue).", "Un écran rouge « BILLET INVALIDE » s'affiche.", B),
            ("3", "Scanner un billet valide présenté à la mauvaise porte / mauvaise tribune ou secteur.", "Un écran rouge s'affiche, indiquant la porte ou le secteur correct afin de réorienter le spectateur.", B),
            ("4", "Scanner un billet annulé/remboursé ou correspondant à un mauvais événement/mauvaise date.", "Un écran rouge affiche le motif explicite correspondant ; l'incident est journalisé (identifiant billet, motif, porte, agent, horodatage) et remonté en temps réel au centre de supervision.", B),
        ],
    ),
    # 5.18
    (
        "5.18",
        "Mode hors ligne et sortie/ré-entrée",
        MODULE_CONTROLE_ACCES,
        "Vérifier la continuité du contrôle d'accès en cas de coupure réseau et la gestion de la sortie/ré-entrée.",
        [
            "Le terminal a téléchargé la liste locale des billets valides avant la coupure réseau",
        ],
        [
            "En cas de coupure réseau, le scan continue localement avec validation par signature cryptographique et liste de révocation locale",
            "Chaque scan hors ligne est horodaté localement puis resynchronisé automatiquement au retour du réseau",
            "Tout écart détecté après resynchronisation (ex. double entrée) est signalé au centre de supervision",
            "Le mode « Scan de sortie » réactive un billet pour permettre une ré-entrée ultérieure par la même zone",
        ],
        [
            ("1", "Couper le réseau du terminal puis scanner un billet valide.", "Un bandeau « Mode hors ligne actif » s'affiche ; le scan continue sur la base locale téléchargée, avec validation par signature cryptographique et liste de révocation locale.", B),
            ("2", "Rétablir le réseau après avoir effectué plusieurs scans hors ligne.", "Chaque scan effectué hors ligne se resynchronise automatiquement avec le serveur central ; tout écart (ex. double entrée détectée après resynchronisation) est signalé au centre de supervision.", B),
            ("3", "Sélectionner le mode « Scan de sortie » pour un événement autorisant la sortie/ré-entrée, puis scanner le billet d'un spectateur qui sort.", "Le billet est réactivé pour permettre une ré-entrée ultérieure par la même zone.", N),
        ],
    ),
    # 5.19
    (
        "5.19",
        "Paramétrage des compétitions, matchs et événements",
        MODULE_BACK_OFFICE,
        "Permettre à l'administrateur back office de créer et paramétrer les compétitions, matchs et événements culturels.",
        [
            "L'administrateur dispose d'un accès au back office",
        ],
        [
            "La création d'une compétition requiert Nom, Logo, Saison, Type, Statut",
            "La création d'un match requiert Compétition associée, Équipe domicile/visiteur, Journée, Date, Heure, Stade, Statut",
            "La création d'un événement culturel requiert Titre, Visuel, Catégorie, Artiste/Intervenant, Description, Date, Heure, Lieu, Statut",
        ],
        [
            ("1", "Créer une compétition en renseignant Nom, Logo, Saison, Type et Statut, puis cliquer sur « Enregistrer ».", "La compétition est enregistrée et disponible dans les listes déroulantes de sélection lors de la création d'un match.", B),
            ("2", "Créer un match en renseignant Compétition, Équipes, Journée, Date, Heure, Stade et Statut.", "Le match est créé et visible dans le catalogue selon son statut (Programmé, En vente, Complet, Reporté, Annulé, Joué).", B),
            ("3", "Créer un événement culturel en renseignant Titre, Visuel, Catégorie, Artiste, Description, Date, Heure, Lieu et Statut.", "L'événement est créé et visible dans le catalogue selon son statut (Programmé, En vente, Complet, Reporté, Annulé, Terminé).", B),
        ],
    ),
    # 5.20
    (
        "5.20",
        "Paramétrage des lieux (stades et salles)",
        MODULE_BACK_OFFICE,
        "Permettre à l'administrateur de créer les lieux, leurs zones et leurs portes.",
        [
            "L'administrateur dispose d'un accès au back office",
        ],
        [
            "La création d'un lieu requiert Nom, Ville, Adresse, Type, Capacité totale, Plan vectoriel",
            "Une zone est rattachée à un lieu avec Nom, Capacité, Catégorie/couleur, Type de placement (Numéroté/Libre)",
            "Une porte est rattachée à des zones et à des tourniquets associés",
        ],
        [
            ("1", "Créer un lieu en renseignant Nom, Ville, Adresse, Type, Capacité totale et en important le plan vectoriel.", "Le lieu est enregistré et disponible dans les listes déroulantes de sélection de lieu lors de la création d'un match ou d'un événement.", B),
            ("2", "Ajouter une zone à un lieu créé (Nom, Capacité, Catégorie/couleur, Type de placement).", "La zone est créée et apparaît sur le plan interactif du lieu associé.", B),
            ("3", "Ajouter une porte à un lieu créé (Nom/numéro, Zones affectées, Tourniquets associés).", "La porte est créée et disponible dans la liste déroulante « Porte affectée » de l'application de contrôle d'accès.", B),
        ],
    ),
    # 5.21
    (
        "5.21",
        "Paramétrage de la billetterie",
        MODULE_BACK_OFFICE,
        "Permettre à l'administrateur de paramétrer les catégories, tarifs, quotas, fenêtres de vente et règles anti-fraude d'un match ou d'un événement.",
        [
            "Un match ou un événement a été créé",
            "Le lieu et ses zones sont paramétrés",
        ],
        [
            "Une catégorie de billet requiert Nom, Zone associée, Couleur, Prix unitaire, Quota, Tarifs réduits éventuels, Places PMR",
            "Une fenêtre de vente définit un Type (Prévente/Vente générale) et des Date/heure d'ouverture et de fermeture",
            "Les règles anti-fraude définissent le plafond de billets par compte, l'activation de la file d'attente virtuelle et la limitation des transferts",
            "Les invitations protocolaires génèrent un billet nominatif gratuit tracé dans le journal des billets émis",
        ],
        [
            ("1", "Créer une catégorie de billet (Nom, Zone, Couleur, Prix, Quota, Tarifs réduits, Places PMR) depuis la fiche d'un match ou d'un événement.", "La catégorie est disponible à la vente sur le catalogue et sur l'écran de sélection des billets, avec le prix et le quota paramétrés.", B),
            ("2", "Créer une fenêtre de vente (Type, Date/heure d'ouverture, Date/heure de fermeture).", "L'événement passe au statut « En vente » sur le portail et l'application à l'heure configurée, puis se ferme automatiquement à la date de fermeture.", B),
            ("3", "Paramétrer les règles anti-fraude (plafond de billets par compte, activation de la file d'attente virtuelle, limitation des transferts) puis cliquer sur « Enregistrer les règles ».", "Les règles définies sont appliquées automatiquement lors de la vente (plafond respecté) et lors du transfert de billet.", B),
            ("4", "Générer un billet gratuit via l'onglet « Invitations et quotas protocolaires » (Nom, Prénom, Catégorie/zone, Motif).", "Le billet nominatif à 0 FCFA est généré et reste tracé dans le journal des billets émis.", N),
        ],
    ),
    # 5.22
    (
        "5.22",
        "Commandes et SAV",
        MODULE_BACK_OFFICE,
        "Permettre à l'administrateur de rechercher une commande et de traiter les demandes de renvoi ou de remboursement.",
        [
            "Au moins une commande existe dans le système",
        ],
        [
            "La recherche de commande s'effectue par référence, téléphone, nom du client ou statut",
            "Les actions disponibles sont : renvoyer les billets, annuler la commande, rembourser (total ou partiel, avec motif)",
            "Le remboursement est exécuté vers le moyen de paiement d'origine",
        ],
        [
            ("1", "Rechercher une commande par référence, numéro de téléphone, nom du client ou statut.", "Les commandes correspondant au critère de recherche s'affichent dans les résultats.", B),
            ("2", "Depuis le détail d'une commande, cliquer sur « Renvoyer les billets ».", "Les billets sont retransmis au client par e-mail et/ou SMS avec succès.", B),
            ("3", "Depuis le détail d'une commande, cliquer sur « Rembourser », renseigner un montant (total ou partiel) et un motif, puis confirmer.", "Le remboursement est exécuté vers le moyen de paiement d'origine et le statut de la commande est mis à jour (remboursée).", B),
        ],
    ),
    # 5.23
    (
        "5.23",
        "Pilotage jour J",
        MODULE_SUPERVISION,
        "Permettre au superviseur de suivre en temps réel les indicateurs de remplissage et de gérer les incidents le jour de l'événement.",
        [
            "L'événement a démarré et les portes scannent des billets",
        ],
        [
            "Le centre de supervision affiche en temps réel : billets vendus, entrées enregistrées, taux de remplissage, capacité restante, temps avant le début",
            "Le bloc « Entrées par minute » affiche une courbe des 5 dernières minutes",
            "Le bloc « Plan du site » affiche une heatmap de fréquentation par zone",
            "Le bloc « Entrées par porte » met en évidence les portes saturées ou sous-utilisées",
            "Un incident créé (Type, Zone/Porte, Gravité, Description, Équipe à notifier) peut être qualifié puis clôturé, et reste consultable dans le rapport de fin d'événement",
        ],
        [
            ("1", "Ouvrir le centre de supervision pour un événement en cours depuis le back office.", "Les indicateurs temps réel s'affichent : billets vendus, entrées enregistrées, taux de remplissage, capacité restante, temps avant le début.", B),
            ("2", "Consulter le bloc « Entrées par minute ».", "Une courbe des 5 dernières minutes s'affiche, permettant de détecter les goulets d'étranglement et les pics d'arrivée.", N),
            ("3", "Consulter les blocs « Plan du site — fréquentation par zone » et « Entrées par porte ».", "Une heatmap du remplissage par zone s'affiche ; le débit et le taux d'utilisation de chaque porte s'affichent, avec mise en évidence des portes saturées ou sous-utilisées.", N),
            ("4", "Cliquer sur « Créer un incident » et renseigner Type, Zone/Porte, Gravité, Description et Équipe à notifier.", "L'incident est créé, peut ensuite être qualifié puis clôturé, et reste consultable après l'événement dans le rapport automatique de fin de match/événement.", N),
        ],
    ),
]


# DESIGN ET PARCOURS CLIENT — (module, introduction éventuelle, [(sous-parcours, [actions])])
PARCOURS_DATA = [
    (
        MODULE_CLIENT,
        None,
        [
            ("1.   Création de compte", [
                "Dans le header du portail, cliquer sur « Se connecter » puis sur le lien « Créer un compte » (l'utilisateur non connecté y est également invité automatiquement à l'étape « Panier » du tunnel d'achat s'il tente de continuer sans être identifié).",
                "Le formulaire de création de compte s'affiche avec les champs suivants à renseigner : « Prénom » (obligatoire), « Nom » (obligatoire), « Indicatif pays » (+237 par défaut) + « Numéro de téléphone mobile » (obligatoire — identifiant principal du compte), « Adresse e-mail » (facultative, recommandée pour l'envoi des billets), « Mot de passe » (obligatoire, avec icône œil d'affichage et pastilles de validation devenant vertes au fur et à mesure : 8 à 20 caractères, au moins une majuscule, une minuscule et un chiffre ou symbole), « Confirmer le mot de passe », case à cocher « J'accepte les Conditions Générales de Vente et la Politique de confidentialité » (obligatoire), case à cocher « Je souhaite recevoir les actualités et offres FECAFOOT/organisateurs » (facultative), bouton « Créer mon compte » et lien « Annuler ».",
                "Renseigner l'ensemble des champs obligatoires du formulaire, cocher la case CGU/confidentialité puis cliquer sur le bouton « Créer mon compte ».",
                "Un code OTP à 6 chiffres est envoyé par SMS au numéro renseigné ; l'écran de vérification s'affiche avec 6 cases de saisie du code, un bouton « Valider » et un lien « Renvoyer le code » (grisé et réactivé après une temporisation de 60 secondes).",
                "Saisir le code OTP reçu par SMS puis cliquer sur « Valider ». La vérification du numéro est obligatoire : elle conditionne la possibilité de recevoir un billet transféré et alimente la lutte anti-fraude (détection de multi-comptes).",
                "Un pop-up de confirmation avec le texte « Votre compte a été créé avec succès » et le bouton « Continuer » s'affiche.",
                "Cliquer sur « Continuer » : l'utilisateur atterrit sur son espace personnel (tableau de bord), ou reprend automatiquement l'étape du tunnel d'achat où il se trouvait si l'inscription a été déclenchée depuis le panier, sans perte des billets déjà sélectionnés.",
            ]),
            ("2.   Connexion", [
                "Cliquer sur le bouton « Se connecter » dans le header du portail ou de l'application.",
                "Le formulaire de connexion s'affiche avec les champs : « Téléphone ou e-mail » (obligatoire), « Mot de passe » (obligatoire, avec icône œil d'affichage), case à cocher « Se souvenir de moi », bouton « Se connecter », lien « Mot de passe oublié ? » et lien « Créer un compte ».",
                "Renseigner l'identifiant (téléphone ou e-mail) et le mot de passe puis cliquer sur le bouton « Se connecter ».",
                "En cas d'échec, le message « Identifiant ou mot de passe incorrect » s'affiche sous le formulaire. Après 5 échecs consécutifs, une temporisation progressive est appliquée puis un captcha est demandé avant toute nouvelle tentative.",
                "En cas de succès, l'utilisateur est redirigé vers la page d'accueil ou vers son espace personnel selon le point d'entrée ; la session reste active 30 jours sur mobile (avec proposition d'activer le déverrouillage biométrique) et 24 heures sur le portail web.",
            ]),
            ("3.   Mot de passe oublié", [
                "Depuis l'écran de connexion, cliquer sur le lien « Mot de passe oublié ? ».",
                "Le formulaire affiche le champ « Numéro de téléphone » (obligatoire) et le bouton « Envoyer le code ».",
                "Saisir le numéro de téléphone puis cliquer sur « Envoyer le code » : un code OTP à 6 chiffres est transmis par SMS.",
                "L'écran de vérification s'affiche avec 6 cases de saisie du code, le bouton « Valider » et le lien « Renvoyer le code » (temporisé 60 secondes) ; saisir le code puis cliquer sur « Valider ».",
                "Le formulaire de réinitialisation s'affiche avec les champs « Nouveau mot de passe » et « Confirmer le mot de passe » (mêmes règles de complexité qu'à l'inscription : 8-20 caractères, majuscule, minuscule, chiffre ou symbole) et le bouton « Réinitialiser ».",
                "Renseigner et confirmer le nouveau mot de passe puis cliquer sur « Réinitialiser » : un message « Votre mot de passe a été réinitialisé avec succès » s'affiche et l'utilisateur est connecté automatiquement à son espace personnel.",
            ]),
        ],
    ),
    (
        MODULE_CATALOGUE,
        None,
        [
            ("1.   Consultation du catalogue par un visiteur non connecté", [
                "Saisir l'URL du portail dans le navigateur (desktop, tablette ou mobile).",
                "Accéder à la page d'accueil sans être connecté. Le header comporte : le logo de la plateforme (retour accueil) ; les rubriques « Compétitions sportives », « Événements », « Matchs », « Concerts & Spectacles », « Infos pratiques » ; une icône de recherche ; une icône de compte ; le sélecteur de langue FR/EN ; le panier avec compteur d'articles (0) ; le bouton « Se connecter ».",
                "Le bandeau principal (hero) met en avant, en rotation automatique, un match phare et un événement culturel phare, chacun avec visuel, titre, date, lieu et bouton d'action (« Voir les matchs » ou « Voir les événements »).",
                "La section « Compétitions à venir » présente des cartes par compétition sportive avec logo, nom, statut (« En cours ») et lien « Voir tout ».",
                "La section « Événements à venir » présente, en grille ou en liste avec pagination ou défilement infini, les événements culturels avec visuel, titre, date, lieu et prix à partir de.",
                "La section « Matchs / Événements à venir » liste les rencontres et manifestations avec, par ligne : date, intitulé (équipes ou nom de l'événement), lieu et ville, heure ; un bouton « Acheter » si la vente est ouverte, sinon un état « Bientôt en vente » (avec date/heure d'ouverture) ou « Complet » ; un badge « Forte demande » ou « Dernières places » lorsque le stock d'une ou plusieurs catégories passe sous un seuil configurable.",
                "Cliquer sur le bouton « Acheter » redirige vers l'écran « Choix des billets » de l'événement (Module 3). Si une file d'attente virtuelle est activée pour cet événement (très forte demande), afficher au préalable la salle d'attente avec position dans la file et temps estimé.",
                "Le footer présente : les liens infos pratiques (accès aux sites, objets interdits, FAQ, CGV, politique de confidentialité, remboursements), les contacts support, les mentions des partenaires et les logos des moyens de paiement.",
            ]),
            ("2.   Recherche et filtrage", [
                "Cliquer sur l'icône de recherche pour ouvrir la barre de recherche, ou cliquer sur « Filtrer » pour ouvrir le panneau de filtres.",
                "Le formulaire de recherche/filtres propose les champs suivants : champ texte libre « Rechercher un match, un événement, une équipe, un artiste... » ; sélecteur de dates « Du » / « Au » (calendrier) ; liste déroulante « Ville / Lieu » ; cases à cocher « Catégorie » (Football, Basketball, Concert, Spectacle, Conférence, Festival...) ; curseur de fourchette de prix « Min » / « Max » en FCFA ; liste déroulante de tri « Date (croissant) », « Prix (croissant) », « Popularité » ; bouton « Appliquer les filtres » et lien « Réinitialiser ».",
                "Renseigner un ou plusieurs critères puis cliquer sur « Appliquer les filtres ». Un même moteur de recherche interroge simultanément le catalogue sportif et le catalogue événementiel.",
                "Les résultats correspondant aux critères s'affichent en temps réel dans la zone de résultats, avec le nombre total de résultats trouvés et la possibilité de modifier les filtres sans recharger la page.",
            ]),
        ],
    ),
    (
        MODULE_BILLETTERIE,
        "Le tunnel d'achat suit un stepper visible en permanence : ① Choix des billets → ② Panier → ③ Paiement → ④ Confirmation. Le panier est réservé pendant une durée paramétrable (10 minutes par défaut).",
        [
            ("1.   Choix des billets — variante Stade (plan interactif)", [
                "L'en-tête de l'écran rappelle : équipes (drapeaux), compétition et journée, date, heure, stade et ville (ex. « Cameroun vs Cap-Vert — Éliminatoires Coupe du Monde — Mardi 11 juin, 20:00, Stade Ahmadou Ahidjo, Yaoundé »). Un bouton « Retour » ramène à la liste des matchs.",
                "Le panneau gauche « Catégories de billets » liste, sous forme de formulaire de sélection, chaque catégorie avec sa pastille de couleur, son prix et sa disponibilité (ex. Tribune Centrale — 15 000 FCFA — Disponible ; Tribune Latérale — 10 000 FCFA — Disponible ; Virage Nord — 5 000 FCFA — Disponible ; Virage Sud — 5 000 FCFA — Disponible ; Tribune VIP — 25 000 FCFA — Disponible ; Tribune VVIP — 50 000 FCFA — Dernières places). Catégories et tarifs sont paramétrables par match dans le back office.",
                "Le plan du stade interactif au centre colore chaque zone selon sa catégorie ; les zones épuisées sont grisées et non sélectionnables. Le survol d'une zone affiche une infobulle avec le nom de la zone, le prix et les places restantes par tranche (« > 100 », « < 100 », « < 20 »). Des boutons zoom +/− et un bouton de réinitialisation de la vue sont disponibles.",
                "Sélectionner une zone directement sur le plan ou une catégorie dans la liste de gauche (les deux sélections sont synchronisées automatiquement).",
                "Le panneau droit « Votre sélection » récapitule, sous forme de formulaire : la zone sélectionnée avec bloc / rangée / siège (si le placement est numéroté) ou la zone seule (si le placement est libre) ; la catégorie et le prix unitaire ; un sélecteur de quantité (boutons − / +) limité au plafond anti-revente (ex. 4 billets par compte et par match, paramétrable) ; le total en FCFA calculé automatiquement.",
                "Cliquer sur le bouton « Ajouter au panier » : les places sont réservées (stock décrémenté de manière atomique) et le compte à rebours de 10 minutes démarre. En cas de conflit (place prise entre-temps par un autre acheteur), la plateforme propose automatiquement les meilleures places équivalentes disponibles dans un pop-up de substitution.",
            ]),
            ("2.   Choix des billets — variante Événement générique", [
                "L'en-tête de l'écran rappelle : titre de l'événement, visuel, artiste/intervenant, date, heure, lieu et ville. Un bouton « Retour » ramène au catalogue.",
                "Le panneau gauche « Catégories de billets » liste, sous forme de formulaire de sélection identique à la verticale stade, chaque catégorie disponible avec pastille de couleur, prix et disponibilité (ex. Carré Or, Fosse debout, Balcon, Catégorie unique...).",
                "Si l'événement dispose d'un placement numéroté, un plan de salle interactif équivalent au plan de stade est proposé, avec les mêmes interactions (zoom, survol avec infobulle, sélection synchronisée liste/plan).",
                "Si l'événement est en placement libre (zone debout, billet simple sans numérotation), le panneau droit propose directement un formulaire simplifié : catégorie sélectionnée, prix unitaire, sélecteur de quantité (− / +), total en FCFA — sans plan interactif.",
                "Renseigner la quantité souhaitée dans le sélecteur (limité au plafond anti-revente paramétrable par événement) puis cliquer sur le bouton « Ajouter au panier ». La même logique de réservation atomique du stock et de compte à rebours de 10 minutes s'applique que pour la verticale stade.",
            ]),
        ],
    ),
    (
        MODULE_PANIER,
        None,
        [
            ("1.   Gestion du panier", [
                "Cliquer sur l'icône panier pour accéder à l'écran « Panier », qui liste chaque billet ajouté avec : intitulé de l'événement (match ou manifestation), catégorie, zone/bloc/rangée/siège, prix unitaire et quantité. Le panier peut contenir plusieurs événements simultanément (matchs et événements culturels mélangés).",
                "Pour chaque ligne, un sélecteur de quantité (− / +) permet de modifier le nombre de billets, une icône « Supprimer » retire la ligne, et un lien « Continuer mes achats » ramène au catalogue sans perdre le panier en cours.",
                "Les frais de service (paramétrables : montant fixe par billet, ex. 500 FCFA, et/ou pourcentage) sont affichés sur une ligne distincte, juste avant le total. Aucun frais supplémentaire ne doit apparaître à l'étape de paiement.",
                "Le compte à rebours d'expiration du panier reste visible en permanence (ex. 09:45). À expiration : les places sont automatiquement libérées, le panier est vidé et un message « Votre réservation a expiré, veuillez recommencer votre sélection » s'affiche avec un bouton « Retour au catalogue ».",
                "Si l'utilisateur n'est pas connecté, un encart l'invite à « Se connecter » ou « Créer un compte » à cette étape (le billet étant nominatif). Un formulaire « Nommer les porteurs » permet, pour chaque billet du panier, de renseigner soit « Moi-même » (titulaire du compte par défaut), soit les champs Prénom, Nom et Téléphone du porteur.",
                "Cliquer sur le bouton « Passer au paiement » pour accéder à l'étape suivante (Module 5).",
            ]),
        ],
    ),
    (
        MODULE_PAIEMENT,
        None,
        [
            ("1.   Choix et exécution du paiement", [
                "L'écran de paiement présente, à gauche, le bloc « Récapitulatif de commande » (événement, date, lieu, détail des places, sous-total, frais de service, TOTAL À PAYER en FCFA) et le compte à rebours du panier ; à droite, le formulaire « Choisir le moyen de paiement » propose quatre options sous forme de boutons radio illustrés : Orange Money, MTN MoMo, Carte Visa, Carte Mastercard.",
                "Sélection « Orange Money » ou « MTN MoMo » : un champ « Numéro à débiter » s'affiche, pré-rempli avec le numéro du compte (modifiable), accompagné du bouton « Confirmer le paiement ». Au clic, une demande de paiement est envoyée (push USSD/API opérateur) et un écran d'attente s'affiche avec le message « Composez votre code secret sur votre téléphone pour confirmer » et un délai maximal de 90 secondes ; un lien « Je n'ai pas reçu la demande, renvoyer » est disponible une fois. Statuts gérés à l'issue : succès, refus, délai dépassé, solde insuffisant.",
                "Sélection « Carte Visa » ou « Carte Mastercard » : redirection vers la page de paiement sécurisée de l'acquéreur (UBA ou équivalent) avec authentification 3-D Secure (formulaire hébergé par l'acquéreur : numéro de carte, date d'expiration, cryptogramme visuel, code reçu par SMS de la banque). Aucune donnée de carte n'est saisie ni stockée sur la plateforme (conformité PCI DSS portée par le prestataire).",
                "Une réassurance est affichée sous le formulaire : le texte « Vos paiements sont 100 % sécurisés » accompagné des logos PCI DSS, Verified by Visa et Mastercard SecureCode.",
            ]),
            ("2.   Gestion des échecs de paiement", [
                "En cas d'échec (refus banque, solde insuffisant, délai dépassé, authentification 3-D Secure échouée), un message d'erreur explicite s'affiche (ex. « Le paiement a échoué : solde insuffisant. Veuillez réessayer ou choisir un autre moyen de paiement. »), avec un bouton « Réessayer » et un lien « Changer de moyen de paiement ». Le panier est conservé tant qu'il n'est pas expiré.",
                "Chaque tentative de paiement (réussie ou échouée) est journalisée avec référence interne, référence opérateur/banque, montant, statut et horodatage, pour traçabilité et réconciliation ultérieure.",
                "En cas de succès, passage automatique à l'écran de confirmation (Module 6). La transaction est enregistrée avec sa référence opérateur/banque pour la réconciliation avec le partenaire monétique.",
            ]),
        ],
    ),
    (
        MODULE_BILLET,
        None,
        [
            ("1.   Confirmation et émission des billets", [
                "L'écran de confirmation affiche : le numéro de commande, le récapitulatif complet de la commande et le statut « Payé » en évidence (badge vert).",
                "Chaque billet est émis automatiquement avec un identifiant unique au format EVT-AAAA-XXXX-XXXX-XX et un QR code signé cryptographiquement ; le QR peut être régénéré de façon dynamique à l'affichage pour empêcher la revente par capture d'écran, tout en restant contrôlable hors ligne grâce à la signature.",
                "Le ou les billets sont envoyés automatiquement par e-mail (pièce jointe PDF imprimable au format A4, un fichier par billet) et/ou par SMS avec un lien sécurisé de téléchargement. Les billets sont disponibles immédiatement dans l'espace « Mes billets », en web comme en mobile.",
                "Les boutons suivants sont proposés sur l'écran de confirmation : « Voir mes billets », « Ajouter au Wallet » (Apple Wallet / Google Wallet), « Télécharger en PDF » et « Transférer un billet ».",
            ]),
        ],
    ),
    (
        MODULE_ESPACE_CLIENT,
        None,
        [
            ("1.   Mes billets", [
                "Le menu latéral de l'espace personnel comporte : Tableau de bord, Mes billets, Commandes, Paiements, Bénéficiaires, Transferts, Notifications, Profil, Paramètres, Aide & support, Déconnexion.",
                "L'écran « Mes billets » présente des onglets à compteurs : Actifs (n), Utilisés (n), Expirés (n), Transférés (n), tous types d'événements confondus (matchs et événements culturels mélangés).",
                "Chaque carte billet affiche : la date (pastille jour/mois), l'intitulé de l'événement, la compétition ou catégorie, l'heure et le lieu, la zone / bloc / rangée / siège et le nombre de billets, un bouton « Afficher QR code » et un menu d'actions (« Télécharger PDF », « Transférer », « Ajouter au Wallet »).",
                "Cliquer sur « Afficher QR code » ouvre le billet en plein écran avec luminosité forcée au maximum, prêt à être scanné.",
            ]),
            ("2.   Commandes et paiements", [
                "L'écran « Commandes » liste l'historique sous forme de tableau avec, par ligne : référence de commande, date, événement(s), montant, statut (payée, remboursée, annulée), et un lien « Voir le détail » ainsi qu'un bouton « Télécharger le justificatif ».",
                "L'écran « Paiements » liste les transactions sous forme de tableau avec, par ligne : date, moyen de paiement utilisé (Orange Money, MTN MoMo, Visa, Mastercard), référence de transaction, montant et statut.",
            ]),
            ("3.   Bénéficiaires, profil et paramètres", [
                "L'écran « Bénéficiaires » propose un bouton « Ajouter un bénéficiaire » ouvrant un formulaire avec les champs : Prénom (obligatoire), Nom (obligatoire), Numéro de téléphone (obligatoire), et le bouton « Enregistrer ». Les bénéficiaires enregistrés apparaissent dans une liste avec les actions « Modifier » et « Supprimer », et accélèrent la saisie du destinataire lors d'un transfert de billet.",
                "L'écran « Profil / Paramètres » propose un formulaire avec les champs : Prénom, Nom, Numéro de téléphone (lecture seule ou modification avec re-vérification OTP), Adresse e-mail, bouton « Changer le mot de passe » (ouvrant les champs Ancien mot de passe / Nouveau mot de passe / Confirmation), sélecteur de langue FR/EN, interrupteurs de préférences de notification (push, SMS, e-mail) par type d'événement (confirmation d'achat, rappels, alertes), liste des compétitions/artistes suivis avec case à cocher, et un lien « Supprimer mon compte » (avec écran de confirmation rappelant les conséquences, conforme à la réglementation locale de protection des données personnelles).",
            ]),
        ],
    ),
    (
        MODULE_TRANSFERT,
        None,
        [
            ("1.   Transfert d'un billet à un proche", [
                "Depuis « Mes billets », sélectionner un billet actif puis cliquer sur « Transférer ». Un billet ne peut être transféré que s'il n'a pas encore été scanné et au plus tard jusqu'au coup d'envoi ou au début de l'événement (délai paramétrable par événement).",
                "Le formulaire de transfert s'affiche avec les champs : bouton bascule « Choisir un bénéficiaire enregistré » / « Saisir un nouveau numéro » ; si bénéficiaire enregistré, une liste déroulante des bénéficiaires (prénom, nom, téléphone) ; si nouveau numéro, les champs Indicatif pays + Numéro de téléphone (obligatoire) et, facultativement, Prénom et Nom du destinataire ; bouton « Continuer ».",
                "Si le destinataire n'a pas de compte, il reçoit un SMS avec un lien d'inscription rapide (formulaire allégé : prénom, nom, mot de passe — le téléphone étant déjà connu) ; le billet lui est automatiquement attribué à la création de son compte.",
                "Un écran de confirmation récapitule : le billet concerné (événement, catégorie, place), le destinataire choisi, et le texte d'avertissement « Le transfert est définitif ; votre QR code d'origine sera invalidé » avec une case à cocher « Je confirme le transfert » et le bouton « Confirmer le transfert ».",
                "À la validation : l'ancien QR code est immédiatement révoqué, un nouveau QR code est généré au nom du destinataire (le billet devient nominatif au nouveau porteur), les deux parties reçoivent une notification (push/SMS/e-mail), et l'historique complet du transfert est conservé à des fins de traçabilité anti-revente.",
                "Limites anti-marché noir appliquées automatiquement : nombre maximal de transferts par billet (ex. 1, paramétrable) et par compte (paramétrable) ; aucun transfert payant n'est autorisé sur la plateforme ; tout compte réalisant des transferts en volume anormal déclenche une alerte consultable dans le back office.",
            ]),
        ],
    ),
    (
        MODULE_CONTROLE_ACCES,
        None,
        [
            ("1.   Connexion agent et scan", [
                "L'agent ouvre l'application de contrôle sur son PDA/tablette et renseigne le formulaire de connexion : « Identifiant agent », « Mot de passe », bouton « Se connecter ».",
                "Après connexion, un formulaire de sélection de mission s'affiche avec deux listes déroulantes : « Événement » (match ou manifestation du jour) et « Porte affectée » (ex. « Porte 6 — Tribune Centrale »), puis le bouton « Démarrer le contrôle ». Le terminal télécharge alors en local la liste des billets valides de la porte/du site (mode hors ligne prêt).",
                "L'écran de scan affiche un viseur caméra avec un cadre de positionnement du QR code, le rappel de l'événement et de la porte en en-tête, et une barre basse avec quatre icônes : « Scanner », « Recherche » (par identifiant billet ou numéro de téléphone), « Historique », « Menu ».",
                "Scanner le QR code du billet présenté par le spectateur.",
                "Cas 1 — Billet valide : un écran vert plein s'affiche avec une coche, la mention « BILLET VALIDE », le nom du porteur, la catégorie/zone/bloc/rangée/siège, l'identifiant du billet et la date/heure du scan, ainsi qu'un bouton « Entrée autorisée ». Au clic, le billet passe au statut « Utilisé » et l'entrée est comptabilisée en temps réel (porte, minute) pour le centre de supervision.",
            ]),
            ("2.   Cas de refus", [
                "Cas « Billet déjà utilisé » : écran rouge plein avec la mention « BILLET DÉJÀ UTILISÉ », affichant l'heure et la porte du premier scan (cas de duplication ou de tentative de fraude).",
                "Cas « Billet invalide / falsifié » : écran rouge avec la mention « BILLET INVALIDE », la signature cryptographique n'ayant pas été reconnue.",
                "Cas « Mauvaise porte / mauvaise tribune ou secteur » : écran rouge indiquant la porte ou le secteur correct, afin de réorienter le spectateur.",
                "Cas « Billet annulé ou remboursé » ou « Mauvais événement / mauvaise date » : écran rouge avec le motif correspondant affiché explicitement.",
                "Dans tous les cas de refus, l'incident est journalisé (identifiant billet, motif, porte, agent, horodatage) et remonté en temps réel au centre de supervision (compteur d'incidents, Module 11).",
            ]),
            ("3.   Mode hors ligne et sortie/ré-entrée", [
                "En cas de coupure réseau détectée par le terminal, un bandeau « Mode hors ligne actif » s'affiche ; le scan continue sur la base locale téléchargée, avec validation par signature cryptographique et liste de révocation locale.",
                "Chaque scan effectué hors ligne est horodaté localement puis automatiquement resynchronisé avec le serveur central dès le retour du réseau ; tout écart (ex. double entrée détectée après resynchronisation) est signalé au centre de supervision.",
                "Si l'événement autorise la sortie/ré-entrée, l'agent sélectionne le mode « Scan de sortie » dans le menu avant de scanner le billet du spectateur qui sort ; le billet est alors réactivé pour permettre une ré-entrée ultérieure par la même zone.",
            ]),
        ],
    ),
]

CHARTE_GRAPHIQUE = [
    "Logo et couleurs institutionnelles cohérents avec l'identité NGSER : bleu marine #243A79 et bleu clair #0B94D3.",
    "Typographie lisible, responsive, adaptée aux formats desktop, tablette et mobile.",
    "Interface épurée mettant en avant le visuel de l'événement (match ou manifestation), la date et le prix dès la page d'accueil.",
]
DESIGN_INTRO = "Cette étape présente le design et le parcours utilisateur de la plateforme unifiée de billetterie."
CREAS_TEXT = "Il s'agira ici de présenter la créa du logo et les créas relatives à chaque rubrique et fonctionnalité (catalogue, plan interactif, tunnel d'achat, espace client, back office, contrôle d'accès, supervision), disponibles dans le référentiel visuel associé au projet."
PARCOURS_INTRO = "Les parcours ci-dessous sont organisés par module. Chaque module regroupe un ou plusieurs sous-parcours, décrits action par action dans un tableau ACTION / COMMENTAIRES. Le terme « événement » désigne indifféremment un match ou une manifestation culturelle, sauf mention contraire."


def parcours_doc(doc):
    """Section DESIGN ET PARCOURS CLIENT (tableaux N° / ACTION / COMMENTAIRES)."""
    doc.add_page_break()
    h(doc, "DESIGN ET PARCOURS CLIENT", 1)
    p(doc, DESIGN_INTRO)
    h(doc, "II.1 Charte graphique", 2)
    bullets(doc, CHARTE_GRAPHIQUE)
    h(doc, "II.2 Créas / IHM", 2)
    p(doc, CREAS_TEXT)
    h(doc, "II.3 Parcours utilisateur — Billetterie unifiée", 2)
    p(doc, PARCOURS_INTRO)
    for module, intro, sous_parcours in PARCOURS_DATA:
        h(doc, module, 2)
        if intro:
            p(doc, intro)
        for titre, actions in sous_parcours:
            h(doc, titre, 3)
            rows = [[str(i), action, ""] for i, action in enumerate(actions, 1)]
            simple_table(doc, ["N°", "ACTION", "COMMENTAIRES"], rows, [1.2, 17.7, 8.0], HEADER_FILL)


def parcours_markdown(lines):
    lines.append("---\n")
    lines.append("## DESIGN ET PARCOURS CLIENT\n")
    lines.append(DESIGN_INTRO + "\n")
    lines.append("### II.1 Charte graphique\n")
    lines.extend(f"- {item}" for item in CHARTE_GRAPHIQUE)
    lines.append("\n### II.2 Créas / IHM\n")
    lines.append(CREAS_TEXT + "\n")
    lines.append("### II.3 Parcours utilisateur — Billetterie unifiée\n")
    lines.append(PARCOURS_INTRO + "\n")
    for module, intro, sous_parcours in PARCOURS_DATA:
        lines.append(f"#### {module}\n")
        if intro:
            lines.append(intro + "\n")
        for titre, actions in sous_parcours:
            lines.append(f"**{titre.replace('   ', ' ')}**\n")
            lines.append("| N° | ACTION | COMMENTAIRES |")
            lines.append("| :---: | :--- | :--- |")
            lines.extend(f"| {i} | {action} | |" for i, action in enumerate(actions, 1))
            lines.append("")


def generate_docx():
    doc = Document()
    section = doc.sections[0]
    section.page_width = Cm(29.7)
    section.page_height = Cm(21.0)
    section.left_margin = Cm(1.4)
    section.right_margin = Cm(1.4)
    section.top_margin = Cm(1.4)
    section.bottom_margin = Cm(1.4)

    header = section.header
    header.is_linked_to_previous = False
    hp = header.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = hp.add_run("BILLETTERIE UNIFIÉE NGSER  ·  Cahier de Recette Stade & Événements  ·  Août 2026")
    set_run(r, 9, False, NAVY)

    footer = section.footer
    footer.is_linked_to_previous = False
    fp = footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = fp.add_run("Cahier de recette fonctionnelle — Plateforme unifiée de billetterie Stade & Événements — Version Web & Application Mobile")
    set_run(r, 8, False, SLATE)

    # Titre principal
    p(doc, "BILLETTERIE UNIFIÉE", 14, True, NAVY, 0, align=WD_ALIGN_PARAGRAPH.CENTER)
    p(doc, "Stade & Événements", 13, True, SLATE, 2, align=WD_ALIGN_PARAGRAPH.CENTER)
    p(doc, "CAHIER DE RECETTE", 26, True, NAVY, 2, align=WD_ALIGN_PARAGRAPH.CENTER)
    p(doc, "Version Web & Application Mobile — Août 2026", 12, False, SLATE, 8, align=WD_ALIGN_PARAGRAPH.CENTER)

    # Métadonnées
    p(doc, "Objet du document :", 11, True, NAVY, 2)
    p(doc, "Ce document regroupe l'ensemble des scénarios et cas de test de recette de la plateforme unifiée de billetterie NGSER (billetterie de stade et billetterie d'événements), établis à partir du Cahier des Charges « BILLETERIE_NGSER_v3 ».", 10.5, False, DARK_NAVY, 6)

    p(doc, "Statut du document :", 11, True, NAVY, 2)
    p(doc, "☒  En cours d'élaboration     ☐  En cours de validation     ☐  Validé", 10.5, False, DARK_NAVY, 6)

    p(doc, "Validation", 11, True, NAVY, 2)
    simple_table(
        doc,
        ["Nom", "Date", "Observations"],
        [
            ["", "", ""],
            ["", "", ""],
            ["", "", ""],
        ],
        [8.0, 5.0, 13.9],
        DARK_FILL,
    )

    p(doc, "Révisions", 11, True, NAVY, 2)
    simple_table(
        doc,
        ["Version", "Date", "Auteur", "Objet"],
        [
            ["1.0", "Août 2026", "NGSER", "Création du document — rédaction des scénarios et cas de test à partir du CDC Billetterie NGSER v3"],
        ],
        [2.5, 3.5, 3.0, 17.9],
        DARK_FILL,
    )

    # Sommaire
    h(doc, "SOMMAIRE", 1)
    sommaire_items = [
        "1  PRÉAMBULE",
        "2  LA RECETTE : NATURE DES TESTS DE RECETTE ET DES ÉLÉMENTS À VÉRIFIER",
        "3  ORGANISATION DE LA PHASE DE RECETTE : RÔLES ET PARTICIPANTS",
        "4  PLAN DE TEST DE LA VÉRIFICATION D'APTITUDE AU BON FONCTIONNEMENT FONCTIONNEL",
        "    4.1  Définition",
        "    4.2  Exécution",
        "5  SCÉNARIOS DE TEST",
        "    5.1  Création de compte",
        "    5.2  Connexion",
        "    5.3  Mot de passe oublié",
        "    5.4  Consultation du catalogue",
        "    5.5  Recherche et filtrage",
        "    5.6  Choix des billets — variante Stade",
        "    5.7  Choix des billets — variante Événement générique",
        "    5.8  Gestion du panier",
        "    5.9  Choix et exécution du paiement",
        "    5.10  Gestion des échecs de paiement",
        "    5.11  Confirmation et émission des billets",
        "    5.12  Mes billets",
        "    5.13  Commandes et paiements",
        "    5.14  Bénéficiaires, profil et paramètres",
        "    5.15  Transfert d'un billet à un proche",
        "    5.16  Connexion agent et scan",
        "    5.17  Cas de refus au contrôle",
        "    5.18  Mode hors ligne et sortie/ré-entrée",
        "    5.19  Paramétrage des compétitions, matchs et événements",
        "    5.20  Paramétrage des lieux (stades et salles)",
        "    5.21  Paramétrage de la billetterie",
        "    5.22  Commandes et SAV",
        "    5.23  Pilotage jour J",
        "6  NIVEAU DE SÉVÉRITÉ DES ANOMALIES",
    ]
    for item in sommaire_items:
        p(doc, item, 9.5, False, DARK_NAVY, 1.5)

    # 1 Préambule
    h(doc, "1  PRÉAMBULE", 1)
    p(
        doc,
        "Le présent Cahier de Recette, établi dans le cadre de la mise en œuvre et de la validation fonctionnelle de la plateforme unifiée de billetterie NGSER (billetterie de stade pour les compétitions sportives et billetterie d'événements pour les manifestations culturelles), a pour objectif de définir les modalités de réalisation des tests d'acceptation des livrables fournis dans le cadre du projet. Il est établi à partir du Cahier des Charges « BILLETERIE_NGSER_v3 » et reprend l'intégralité des 11 modules fonctionnels qui y sont décrits. Il comprend :",
    )
    bullets(
        doc,
        [
            "La définition du périmètre de la recette (ce qui sera réceptionné, ce qu'est une anomalie),",
            "Les rôles des intervenants durant la recette (qui participera aux phases de recette),",
            "Les plans de test (ce qui sera testé et comment).",
        ],
    )
    p(doc, "Ce Cahier de Recette est utilisé :", space_before=4)
    for item in (
        "1.  Pour la recette usine conduite par la Direction de Projet NGSER et le client (maîtrise d'ouvrage) ;",
        "2.  Pour les Vérifications d'Aptitude au Bon Fonctionnement (VABF) Techniques et Fonctionnelles conduites par la Direction Technique et Informatique (DTI).",
    ):
        p(doc, item, 10.5, False, DARK_NAVY, 2)
    p(
        doc,
        "Dans la suite de ce document, le terme de « recette » est utilisé comme synonyme des phases de « VABF Technique et Fonctionnelle ». Le présent Cahier de Recette décrit la recette utilisateur de la plateforme de billetterie unifiée, couvrant les 11 modules suivants : Client, Catalogue matchs & événements, Billetterie (sélection des billets), Panier, Paiement, Billet électronique, Espace client, Transfert de billet, Contrôle d'accès, Back office et Supervision temps réel.",
        space_before=4,
    )

    # 2 La recette
    h(doc, "2  LA RECETTE : NATURE DES TESTS DE RECETTE ET DES ÉLÉMENTS À VÉRIFIER", 1)
    p(
        doc,
        "L'ensemble des tests qui seront réalisés est détaillé dans le module Plan de Test de ce document et précise les scénarios de tests de chaque module fonctionnel de la plateforme.",
    )
    p(doc, "Les Plans de Test définissent :")
    bullets(
        doc,
        [
            "Les grandes fonctions à tester,",
            "Selon quels scénarios,",
            "Avec quelles données.",
        ],
    )
    p(doc, "Ces informations sont décrites sous forme de fiches de test.", space_before=2)
    p(doc, "La conformité de l'application est établie à l'issue de l'exécution des Plans de Test du présent document.")

    # 3 Organisation
    h(doc, "3  ORGANISATION DE LA PHASE DE RECETTE : RÔLES ET PARTICIPANTS", 1)
    p(
        doc,
        "Afin d'assurer le suivi et la coordination des travaux de recette, les responsables considérés comme les points de contact privilégiés durant cette phase sont :",
    )
    bullets(
        doc,
        [
            "Le Chef Produit NGSER,",
            "Le Responsable de la Recette de la Direction de Projet NGSER,",
            "Le Responsable de la Maîtrise d'Ouvrage (client),",
            "Le Responsable de la Direction Technique et Informatique (DTI).",
        ],
    )
    p(doc, "De façon synthétique, l'intervention de ces rôles se déroule de la façon suivante :", space_before=4)
    bullets(
        doc,
        [
            "Le Responsable de la Recette de la Direction de Projet procède aux tests de consultation, de recette technique et de recette fonctionnelle en suivant les Plans de Tests définis dans ce document. Il déclare auprès de la Maîtrise d'Ouvrage les éventuelles anomalies qu'il rencontre et remplit les fiches correspondantes. Ces fiches doivent être complètement remplies et comporter les informations permettant à la DTI d'investiguer les causes de l'anomalie. Il effectue également la vérification des corrections fournies par la DTI et a la charge de ré-tester les correctifs apportés.",
            "Le Responsable de la Recette de la Direction de Projet et le Responsable de la Maîtrise d'Ouvrage proposent une qualification (niveau de sévérité) des anomalies, en vérifiant que la fiche d'anomalie est correctement renseignée. Ils communiquent les fiches d'anomalies à la DTI.",
            "L'équipe de la DTI effectue la correction des anomalies, sa vérification et la préparation de la livraison des correctifs. Cette équipe effectue également la livraison des correctifs.",
            "Le Responsable de la Recette de la Direction de Projet confirme la livraison des correctifs à la Maîtrise d'Ouvrage. Il réalise un point régulier au cours duquel le niveau de sévérité proposé pour les anomalies est confirmé ou requalifié en accord avec les deux parties. Dans le cas où les informations fournies dans une fiche d'anomalie s'avéreraient insuffisantes pour permettre la correction, le traitement de cette fiche est suspendu jusqu'à l'obtention des informations nécessaires.",
        ],
    )

    # 4 Plan de test
    h(doc, "4  PLAN DE TEST DE LA VÉRIFICATION D'APTITUDE AU BON FONCTIONNEMENT FONCTIONNEL", 1)
    h(doc, "4.1  Définition", 2)
    p(
        doc,
        "Il s'agit de vérifier le bon fonctionnement de bout en bout des modules applicatifs (enchaînement des fonctions), du catalogue jusqu'au contrôle d'accès sur site, en couvrant les deux verticales de la plateforme (stade et événements).",
    )
    p(
        doc,
        "Lorsque les modules applicatifs auront été jugés fonctionnellement stables, des tests techniques aux limites seront réalisés (charge, montée en charge lors des ouvertures de vente, résilience du mode hors ligne du contrôle d'accès).",
    )

    h(doc, "4.2  Exécution", 2)
    p(
        doc,
        "Le tableau ci-dessous indique l'ensemble des scénarios de test fonctionnels qui seront exécutés dans le cadre de la VABF Fonctionnelle, module par module. L'ordre d'apparition dans le tableau est l'ordre dans lequel les tests seront réalisés.",
    )

    plan_rows = []
    total_cases = 0
    for code, name, _mod, _but, _pr, _rl, cases in SCENARIOS_DATA:
        nb = len(cases)
        total_cases += nb
        plan_rows.append([code, name, str(nb), "À réaliser", ""])
    plan_rows.append(["", "TOTAL", str(total_cases), "", ""])

    simple_table(
        doc,
        ["CODE", "INTITULÉ DU SCÉNARIO", "NOMBRE DE CAS DE TEST", "STATUT", "DATE DES TESTS"],
        plan_rows,
        [2.2, 13.5, 3.8, 3.4, 4.0],
        HEADER_FILL,
    )

    # 5 Scénarios de test
    h(doc, "5  SCÉNARIOS DE TEST", 1)

    for sc in SCENARIOS_DATA:
        scenario_doc(doc, *sc)

    # 6 Niveau de sévérité des anomalies
    h(doc, "6  NIVEAU DE SÉVÉRITÉ DES ANOMALIES", 1)
    p(
        doc,
        "Les anomalies constatées pendant la recette sont affectées d'un niveau de sévérité déterminant leur importance :",
    )
    bullets(
        doc,
        [
            "Anomalie de sévérité 1 (S1) : anomalie bloquant l'application et empêchant toute opération, ou encore, anomalie définie comme telle d'un commun accord entre les parties pendant la recette.",
            "Anomalie de sévérité 2 (S2) : anomalie bloquant totalement l'exécution d'une fonction s'adressant à l'utilisateur final ou lui fournissant un résultat inexploitable mais autorisant l'utilisation de l'application pour d'autres fonctions, ou encore, anomalie conduisant à des pertes d'informations ou à des erreurs d'intégrité dans les bases de données, ou encore, anomalie définie comme telle d'un commun accord entre les parties pendant la recette.",
            "Anomalie de sévérité 3 (S3) : anomalie ne bloquant pas l'utilisation de l'application ou d'une fonction principale de l'application mais pouvant perturber sous certaines conditions leur fonctionnement, ou encore, anomalie définie comme telle d'un commun accord entre les parties pendant la recette. Ces perturbations conduisent à des limitations d'utilisation non critiques ou d'impact faible car pouvant être contournées. Ces anomalies ne doivent pas conduire à des pertes d'informations ou d'intégrité dans les bases de données gérées par l'application.",
            "Anomalie de sévérité 4 (S4) : anomalie ne bloquant pas le fonctionnement de l'application (anomalie mineure et d'impact négligeable, par exemple d'ordre cosmétique), ou encore, anomalie définie comme telle d'un commun accord entre les parties pendant la recette.",
        ],
    )

    p(doc, "Nom et Prénoms :", 11, False, DARK_NAVY, 3, 20)
    p(doc, "Date :", 11, False, DARK_NAVY, 3)
    p(doc, "Visa :", 11, False, DARK_NAVY, 3)

    # Design et parcours client
    parcours_doc(doc)

    # Sauvegardes
    try:
        doc.save(OUT_DOWNLOADS)
        print(f"[DOCX] Sauvegardé avec succès dans : {OUT_DOWNLOADS}")
    except Exception as e:
        print(f"[DOCX-WARN] Impossible d'écrire dans {OUT_DOWNLOADS}: {e}")

    try:
        os.makedirs(os.path.dirname(OUT_DOCS), exist_ok=True)
        doc.save(OUT_DOCS)
        print(f"[DOCX] Sauvegardé avec succès dans : {OUT_DOCS}")
    except Exception as e:
        print(f"[DOCX-WARN] Impossible d'écrire dans {OUT_DOCS}: {e}")


def generate_markdown():
    lines = []
    lines.append("# BILLETTERIE UNIFIÉE — STADE & ÉVÉNEMENTS")
    lines.append("## CAHIER DE RECETTE")
    lines.append("**Version Web & Application Mobile — Août 2026**\n")
    lines.append("### Objet du document")
    lines.append("Ce document regroupe l'ensemble des scénarios et cas de test de recette de la plateforme unifiée de billetterie NGSER (billetterie de stade et billetterie d'événements), établis à partir du Cahier des Charges « BILLETERIE_NGSER_v3 ».\n")
    lines.append("### Statut du document")
    lines.append("- [x] En cours d'élaboration")
    lines.append("- [ ] En cours de validation")
    lines.append("- [ ] Validé\n")

    lines.append("### Validation")
    lines.append("| Nom | Date | Observations |")
    lines.append("| :--- | :--- | :--- |")
    lines.append("| | | |")
    lines.append("| | | |")
    lines.append("| | | |\n")

    lines.append("### Révisions")
    lines.append("| Version | Date | Auteur | Objet |")
    lines.append("| :--- | :--- | :--- | :--- |")
    lines.append("| 1.0 | Août 2026 | NGSER | Création du document — rédaction des scénarios et cas de test à partir du CDC Billetterie NGSER v3 |\n")

    lines.append("---")
    lines.append("## SOMMAIRE\n")
    lines.append("1. [PRÉAMBULE](#1-préambule)")
    lines.append("2. [LA RECETTE : NATURE DES TESTS ET ÉLÉMENTS À VÉRIFIER](#2-la-recette--nature-des-tests-de-recette-et-des-éléments-à-vérifier)")
    lines.append("3. [ORGANISATION DE LA PHASE DE RECETTE : RÔLES ET PARTICIPANTS](#3-organisation-de-la-phase-de-recette--rôles-et-participants)")
    lines.append("4. [PLAN DE TEST DE LA VÉRIFICATION D'APTITUDE AU BON FONCTIONNEMENT FONCTIONNEL](#4-plan-de-test-de-la-vérification-daptitude-au-bon-fonctionnement-fonctionnel)")
    lines.append("   - 4.1 Définition")
    lines.append("   - 4.2 Exécution")
    lines.append("5. [SCÉNARIOS DE TEST](#5-scénarios-de-test)")
    for code, name, _, _, _, _, _ in SCENARIOS_DATA:
        lines.append(f"   - [{code} {name}](#{code.replace('.', '')}-{name.lower().replace(' ', '-').replace('—', '').replace('&', '').replace('é', 'e').replace('è', 'e')})")
    lines.append("6. [NIVEAU DE SÉVÉRITÉ DES ANOMALIES](#6-niveau-de-sévérité-des-anomalies)\n")

    lines.append("---")
    lines.append("## 1 PRÉAMBULE\n")
    lines.append("Le présent Cahier de Recette, établi dans le cadre de la mise en œuvre et de la validation fonctionnelle de la plateforme unifiée de billetterie NGSER (billetterie de stade pour les compétitions sportives et billetterie d'événements pour les manifestations culturelles), a pour objectif de définir les modalités de réalisation des tests d'acceptation des livrables fournis dans le cadre du projet. Il est établi à partir du Cahier des Charges « BILLETERIE_NGSER_v3 » et reprend l'intégralité des 11 modules fonctionnels qui y sont décrits. Il comprend :\n")
    lines.append("- La définition du périmètre de la recette (ce qui sera réceptionné, ce qu'est une anomalie),")
    lines.append("- Les rôles des intervenants durant la recette (qui participera aux phases de recette),")
    lines.append("- Les plans de test (ce qui sera testé et comment).\n")
    lines.append("Ce Cahier de Recette est utilisé :")
    lines.append("1. Pour la recette usine conduite par la Direction de Projet NGSER et le client (maîtrise d'ouvrage) ;")
    lines.append("2. Pour les Vérifications d'Aptitude au Bon Fonctionnement (VABF) Techniques et Fonctionnelles conduites par la Direction Technique et Informatique (DTI).\n")
    lines.append("Dans la suite de ce document, le terme de « recette » est utilisé comme synonyme des phases de « VABF Technique et Fonctionnelle ». Le présent Cahier de Recette décrit la recette utilisateur de la plateforme de billetterie unifiée, couvrant les 11 modules suivants : Client, Catalogue matchs & événements, Billetterie (sélection des billets), Panier, Paiement, Billet électronique, Espace client, Transfert de billet, Contrôle d'accès, Back office et Supervision temps réel.\n")

    lines.append("## 2 LA RECETTE : NATURE DES TESTS DE RECETTE ET DES ÉLÉMENTS À VÉRIFIER\n")
    lines.append("L'ensemble des tests qui seront réalisés est détaillé dans le module Plan de Test de ce document et précise les scénarios de tests de chaque module fonctionnel de la plateforme.\n")
    lines.append("Les Plans de Test définissent :")
    lines.append("- Les grandes fonctions à tester,")
    lines.append("- Selon quels scénarios,")
    lines.append("- Avec quelles données.\n")
    lines.append("Ces informations sont décrites sous forme de fiches de test.")
    lines.append("La conformité de l'application est établie à l'issue de l'exécution des Plans de Test du présent document.\n")

    lines.append("## 3 ORGANISATION DE LA PHASE DE RECETTE : RÔLES ET PARTICIPANTS\n")
    lines.append("Afin d'assurer le suivi et la coordination des travaux de recette, les responsables considérés comme les points de contact privilégiés durant cette phase sont :")
    lines.append("- Le Chef Produit NGSER,")
    lines.append("- Le Responsable de la Recette de la Direction de Projet NGSER,")
    lines.append("- Le Responsable de la Maîtrise d'Ouvrage (client),")
    lines.append("- Le Responsable de la Direction Technique et Informatique (DTI).\n")
    lines.append("De façon synthétique, l'intervention de ces rôles se déroule de la façon suivante :\n")
    lines.append("- **Le Responsable de la Recette de la Direction de Projet** procède aux tests de consultation, de recette technique et de recette fonctionnelle en suivant les Plans de Tests définis dans ce document. Il déclare auprès de la Maîtrise d'Ouvrage les éventuelles anomalies qu'il rencontre et remplit les fiches correspondantes. Ces fiches doivent être complètement remplies et comporter les informations permettant à la DTI d'investiguer les causes de l'anomalie. Il effectue également la vérification des corrections fournies par la DTI et a la charge de ré-tester les correctifs apportés.")
    lines.append("- **Le Responsable de la Recette de la Direction de Projet et le Responsable de la Maîtrise d'Ouvrage** proposent une qualification (niveau de sévérité) des anomalies, en vérifiant que la fiche d'anomalie est correctement renseignée. Ils communiquent les fiches d'anomalies à la DTI.")
    lines.append("- **L'équipe de la DTI** effectue la correction des anomalies, sa vérification et la préparation de la livraison des correctifs. Cette équipe effectue également la livraison des correctifs.")
    lines.append("- **Le Responsable de la Recette de la Direction de Projet** confirme la livraison des correctifs à la Maîtrise d'Ouvrage. Il réalise un point régulier au cours duquel le niveau de sévérité proposé pour les anomalies est confirmé ou requalifié en accord avec les deux parties. Dans le cas où les informations fournies dans une fiche d'anomalie s'avéreraient insuffisantes pour permettre la correction, le traitement de cette fiche est suspendu jusqu'à l'obtention des informations nécessaires.\n")

    lines.append("## 4 PLAN DE TEST DE LA VÉRIFICATION D'APTITUDE AU BON FONCTIONNEMENT FONCTIONNEL\n")
    lines.append("### 4.1 Définition\n")
    lines.append("Il s'agit de vérifier le bon fonctionnement de bout en bout des modules applicatifs (enchaînement des fonctions), du catalogue jusqu'au contrôle d'accès sur site, en couvrant les deux verticales de la plateforme (stade et événements).\n")
    lines.append("Lorsque les modules applicatifs auront été jugés fonctionnellement stables, des tests techniques aux limites seront réalisés (charge, montée en charge lors des ouvertures de vente, résilience du mode hors ligne du contrôle d'accès).\n")

    lines.append("### 4.2 Exécution\n")
    lines.append("Le tableau ci-dessous indique l'ensemble des scénarios de test fonctionnels qui seront exécutés dans le cadre de la VABF Fonctionnelle, module par module. L'ordre d'apparition dans le tableau est l'ordre dans lequel les tests seront réalisés.\n")
    lines.append("| CODE | INTITULÉ DU SCÉNARIO | NOMBRE DE CAS DE TEST | STATUT | DATE DES TESTS |")
    lines.append("| :--- | :--- | :---: | :--- | :--- |")
    total_cases = 0
    for code, name, _, _, _, _, cases in SCENARIOS_DATA:
        nb = len(cases)
        total_cases += nb
        lines.append(f"| {code} | {name} | {nb} | À réaliser | |")
    lines.append(f"| | **TOTAL** | **{total_cases}** | | |\n")

    lines.append("## 5 SCÉNARIOS DE TEST\n")
    for code, name, module, but, prereqs, rules, cases in SCENARIOS_DATA:
        lines.append(f"### {code}  {name}\n")
        lines.append("**DESCRIPTION DU SCÉNARIO**\n")
        lines.append(f"- **Nom du scénario :** {name}")
        lines.append(f"- **Code du scénario :** {code}")
        lines.append(f"- **Module :** {module}")
        lines.append(f"- **But ou objet du scénario :** {but}\n")
        lines.append("**Prérequis (Données nécessaires au scénario) :**")
        for p_item in prereqs:
            lines.append(f"- {p_item}")
        lines.append("\n**RÈGLES DE GESTION (Ensemble des règles de gestion liées à ce scénario) :**")
        for r_item in rules:
            lines.append(f"- {r_item}")
        lines.append("")
        lines.append("| ID | DESCRIPTION DU TEST À RÉALISER | RÉSULTATS ATTENDUS | STATUT (OK/KO) | CRITICITÉ (BLOQUANT/NON BLOQUANT) | DATE DE CONSTAT | DESCRIPTION DE L'ANOMALIE | TYPE (ANOMALIE OU ÉVOLUTION) |")
        lines.append("| :---: | :--- | :--- | :---: | :---: | :---: | :--- | :---: |")
        for case in cases:
            lines.append(f"| {case[0]} | {case[1]} | {case[2]} | | | | | |")
        lines.append("\n---\n")

    lines.append("## 6 NIVEAU DE SÉVÉRITÉ DES ANOMALIES\n")
    lines.append("Les anomalies constatées pendant la recette sont affectées d'un niveau de sévérité déterminant leur importance :\n")
    lines.append("- **Anomalie de sévérité 1 (S1) :** anomalie bloquant l'application et empêchant toute opération, ou encore, anomalie définie comme telle d'un commun accord entre les parties pendant la recette.")
    lines.append("- **Anomalie de sévérité 2 (S2) :** anomalie bloquant totalement l'exécution d'une fonction s'adressant à l'utilisateur final ou lui fournissant un résultat inexploitable mais autorisant l'utilisation de l'application pour d'autres fonctions, ou encore, anomalie conduisant à des pertes d'informations ou à des erreurs d'intégrité dans les bases de données, ou encore, anomalie définie comme telle d'un commun accord entre les parties pendant la recette.")
    lines.append("- **Anomalie de sévérité 3 (S3) :** anomalie ne bloquant pas l'utilisation de l'application ou d'une fonction principale de l'application mais pouvant perturber sous certaines conditions leur fonctionnement, ou encore, anomalie définie comme telle d'un commun accord entre les parties pendant la recette. Ces perturbations conduisent à des limitations d'utilisation non critiques ou d'impact faible car pouvant être contournées. Ces anomalies ne doivent pas conduire à des pertes d'informations ou d'intégrité dans les bases de données gérées par l'application.")
    lines.append("- **Anomalie de sévérité 4 (S4) :** anomalie ne bloquant pas le fonctionnement de l'application (anomalie mineure et d'impact négligeable, par exemple d'ordre cosmétique), ou encore, anomalie définie comme telle d'un commun accord entre les parties pendant la recette.\n")
    lines.append("\n**Nom et Prénoms :** ___________________________\n")
    lines.append("**Date :** ___________________________\n")
    lines.append("**Visa :** ___________________________\n")

    parcours_markdown(lines)

    content = "\n".join(lines)
    os.makedirs(os.path.dirname(OUT_MD), exist_ok=True)
    with open(OUT_MD, "w", encoding="utf-8") as f:
        f.write(content)
    print(f"[MD] Sauvegardé avec succès dans : {OUT_MD}")

    try:
        os.makedirs(os.path.dirname(OUT_ARTIFACT), exist_ok=True)
        with open(OUT_ARTIFACT, "w", encoding="utf-8") as f:
            f.write(content)
        print(f"[ARTIFACT] Sauvegardé avec succès dans : {OUT_ARTIFACT}")
    except Exception as e:
        print(f"[ARTIFACT-WARN] : {e}")


def main():
    print("Lancement de la génération du Cahier de Recette officiel...")
    print(f"Nombre total de scénarios : {len(SCENARIOS_DATA)}")
    total_cases = sum(len(s[6]) for s in SCENARIOS_DATA)
    print(f"Nombre total de cas de test : {total_cases}")
    generate_docx()
    generate_markdown()
    print("Génération terminée avec succès !")


if __name__ == "__main__":
    main()

