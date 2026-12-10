# -*- coding: utf-8 -*-
"""Cahier de recette frontoffice NGTICKET — aligné sur le portail web livré."""
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

OUT = r"C:\Users\PC-NGSER\Downloads\Cahier_de_Recette_NGTICKET_Frontoffice.docx"

NAVY = RGBColor(0x1E, 0x3A, 0x8A)
SLATE = RGBColor(0x33, 0x41, 0x55)
RED = RGBColor(0xB9, 0x1C, 0x1C)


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
        set_run(run, 11)


def h(doc, text, level=1):
    para = doc.add_heading(text, level=level)
    for run in para.runs:
        run.font.color.rgb = NAVY
        run.font.name = "Calibri"
    return para


def cell_text(cell, text, size=8, bold=False, color=None, fill=None):
    cell.text = ""
    para = cell.paragraphs[0]
    para.paragraph_format.space_after = Pt(0)
    para.paragraph_format.space_before = Pt(0)
    run = para.add_run(text)
    set_run(run, size, bold, color or RGBColor(0x0F, 0x17, 0x2A))
    if fill:
        shade(cell, fill)
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    mar = OxmlElement("w:tcMar")
    for edge, val in (("top", "40"), ("left", "60"), ("bottom", "40"), ("right", "60")):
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


def simple_table(doc, headers, rows, widths, header_fill="1E3A8A"):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, header in enumerate(headers):
        cell_text(table.rows[0].cells[i], header, 8, True, RGBColor(255, 255, 255), header_fill)
    for r, row in enumerate(rows):
        fill = "F8FAFC" if r % 2 == 0 else "FFFFFF"
        for c, value in enumerate(row):
            cell_text(table.rows[r + 1].cells[c], str(value), 8, False, None, fill)
    set_widths(table, widths)
    doc.add_paragraph().paragraph_format.space_after = Pt(4)
    return table


HEADERS = [
    "ID",
    "Description du test",
    "Résultat attendu",
    "Statut",
    "Criticité",
    "Date",
    "Anomalie",
    "Type",
]
WIDTHS = [1.1, 6.4, 6.6, 1.6, 2.3, 1.7, 3.4, 2.2]


def test_table(doc, cases):
    rows = []
    for case in cases:
        rows.append([case[0], case[1], case[2], "", case[3], "", "", ""])
    simple_table(doc, HEADERS, rows, WIDTHS)


def scenario(doc, code, name, module, but, prereqs, rules, cases):
    h(doc, f"{code}  {name}", 2)
    p(doc, "DESCRIPTION DU SCÉNARIO", 11, True, NAVY, 4)
    meta = [
        ["Nom du scénario", name],
        ["Code", code],
        ["Module", module],
        ["Objet", but],
    ]
    simple_table(doc, ["Rubrique", "Contenu"], meta, [4.5, 20.8], "0F172A")
    p(doc, "Prérequis", 11, True, space_before=4, space_after=2)
    bullets(doc, prereqs)
    p(doc, "Règles de gestion", 11, True, space_before=6, space_after=2)
    bullets(doc, rules)
    p(doc, "Cas de test", 11, True, space_before=6, space_after=2)
    test_table(doc, cases)


SCENARIOS = []


def add(code, name, module, but, prereqs, rules, cases):
    SCENARIOS.append((code, name, module, but, prereqs, rules, cases))


B = "BLOQUANT"
N = "NON BLOQUANT"
PREREQ_CLIENT_CONNECTED = "Le client est connecté."
MOD_CLIENT = "MODULE CLIENT"
MOD_CATALOGUE = "MODULE CATALOGUE"
MOD_BILLETTERIE = "MODULE BILLETTERIE"
MOD_PANIER = "MODULE PANIER"
MOD_PAIEMENT = "MODULE PAIEMENT"
MOD_ESPACE_CLIENT = "MODULE ESPACE CLIENT"
MOD_TRANSFERT = "MODULE TRANSFERT"

add(
    "5.1",
    "Accueil et navigation",
    "FRONTOFFICE — Navigation",
    "Vérifier que le visiteur atteint le portail, s’oriente et ouvre une offre depuis l’accueil.",
    [
        "Portail web accessible (navigateur desktop, tablette ou mobile).",
        "Au moins une offre publiée, dont une mise en avant si le hero est alimenté.",
    ],
    [
        "Le header affiche NGTICKET, les liens Accueil, Événements et Infos, le panier et l’accès compte.",
        "La recherche du header envoie vers /catalogue avec le mot-clé saisi.",
        "L’accueil présente le carousel des événements phares (ou une bannière de repli), le bloc À la une et le programme.",
        "Sous 1024 px, le menu hamburger reprend les mêmes liens et la recherche.",
        "Le pied de page est présent sur les pages du portail.",
    ],
    [
        ("1", "Ouvrir la racine du portail sans être connecté.", "L’accueil s’affiche avec le header, le hero ou la bannière de repli, le parcours d’achat en 3 étapes et le programme. Le bouton Se connecter et le panier sont visibles.", B),
        ("2", "Depuis le hero, utiliser Précédent / Suivant s’il y a plusieurs visuels, puis cliquer le visuel ou son bouton d’action.", "Le carousel change d’offre. Le clic ouvre la fiche /evenement/{id} de l’offre affichée.", B),
        ("3", "Cliquer une carte À la une, puis Tout le catalogue.", "La carte ouvre la fiche de l’offre. Tout le catalogue ouvre /catalogue.", N),
        ("4", "Saisir « stade » dans la recherche du header et valider Chercher. Répéter depuis le menu mobile.", "Le catalogue s’ouvre filtré sur le mot-clé. Le menu mobile propose Accueil, Événements, Infos et la recherche.", B),
    ],
)

add(
    "5.2",
    "Création de compte",
    MOD_CLIENT,
    "Permettre à un visiteur de créer un compte client, identifié par son téléphone.",
    [
        "Aucun compte n’existe déjà avec le numéro utilisé.",
        "Le téléphone peut recevoir un SMS.",
    ],
    [
        "Champs obligatoires : Nom, Prénom, indicatif, numéro, mot de passe, confirmation, case CGV.",
        "L’e-mail est facultatif. Il n’existe pas de case d’abonnement aux actualités.",
        "Indicatif par défaut : +225. Liste proposée : +225, +237, +221, +226, +223, +228, +229, +241, +242, +243, +33.",
        "Mot de passe : au moins 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial parmi @ # $ % ^ & + = -. Pas d’espace.",
        "Les deux champs mot de passe ont une icône pour afficher ou masquer la saisie.",
        "La case CGV pointe vers la page Infos. Elle est cochée par défaut ; la décocher bloque l’envoi.",
        "Compte créé inactif tant que l’OTP d’activation n’est pas validé, sauf si l’API renvoie déjà un jeton.",
        "Si l’URL contient ?next=, le parcours reprend cette page après activation.",
    ],
    [
        ("1", "Depuis Se connecter puis Créer un compte, ouvrir /inscription.", "Le formulaire Créer un compte affiche Nom, Prénom, indicatif +225, téléphone, e-mail optionnel, mot de passe, confirmation et la case CGV. Le lien Se connecter est présent.", B),
        ("2", "Soumettre un dossier complet et conforme, e-mail vide, CGV cochée.", "Aucun message d’erreur. L’utilisateur arrive sur Activez votre compte (/verification-otp) avec son numéro affiché, ou directement dans l’espace client si le compte est déjà actif.", B),
        ("3", "Soumettre un mot de passe sans majuscule, sans chiffre ou sans caractère spécial.", "Le formulaire reste affiché. Le message exige 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial.", B),
        ("4", "Saisir deux mots de passe différents, puis décocher les CGV sur un autre essai valide.", "Premier cas : « Les mots de passe ne correspondent pas. » Second cas : acceptation des CGV exigée. Aucun compte n’est créé.", B),
        ("5", "Depuis le panier non connecté, partir vers la connexion puis Créer un compte.", "L’inscription conserve le paramètre next. Après activation, le tunnel d’achat reprend sans perte du panier.", B),
    ],
)

add(
    "5.3",
    "Activation du compte par OTP",
    MOD_CLIENT,
    "Activer le compte par un code SMS à 6 chiffres.",
    [
        "Une inscription vient d’être soumise, ou une connexion a renvoyé vers l’activation.",
        "Le SMS de code est reçu.",
    ],
    [
        "Le code comporte 6 chiffres, saisis dans 6 cases. La saisie avance automatiquement.",
        "Le renvoi est indisponible pendant le compte à rebours (environ 60 secondes), puis le lien Renvoyer le code maintenant apparaît.",
        "Un code valide avec jeton ouvre l’espace client. Sans jeton, la connexion affiche « Votre compte est activé ».",
        "Un code incomplet ou invalide ne connecte pas l’utilisateur.",
    ],
    [
        ("1", "Arriver sur la page après une inscription.", "Le titre Activez votre compte s’affiche, le numéro est visible, six cases sont présentes et le renvoi est minuté.", B),
        ("2", "Saisir le code SMS reçu et valider.", "Le compte est activé. L’espace client s’ouvre, ou la page de connexion confirme l’activation.", B),
        ("3", "Saisir 000000 ou un code tronqué.", "Un message d’erreur s’affiche. L’utilisateur reste sur la page de vérification.", B),
        ("4", "Attendre la fin du compte à rebours puis cliquer Renvoyer le code maintenant.", "Un nouveau SMS part. Le minuteur repart. L’ancien code n’est plus le seul moyen de terminer l’activation.", N),
    ],
)

add(
    "5.4",
    "Connexion et déconnexion",
    MOD_CLIENT,
    "Authentifier un client par téléphone ou e-mail, puis fermer la session.",
    [
        "Un compte client actif existe.",
        "Le mot de passe est connu.",
    ],
    [
        "L’identifiant accepté est le téléphone ou l’e-mail, plus le mot de passe.",
        "Le lien Mot de passe oublié ? mène à /mot-de-passe-oublie.",
        "La case Rester connecté 24 h sur le web est affichée et cochée par défaut.",
        "Après 5 échecs sur la même page, une case « Je ne suis pas un robot » bloque l’envoi tant qu’elle n’est pas cochée.",
        "Un compte non activé est renvoyé vers l’OTP d’activation. Un second facteur renvoie vers la vérification OTP.",
        "Le header non connecté ouvre une fenêtre de connexion rapide. Le menu compte connecté propose Mon espace, Modifier mes informations et Se déconnecter.",
        "La déconnexion demande une confirmation, puis ramène à /connexion.",
        "Le paramètre next est respecté après une connexion réussie.",
    ],
    [
        ("1", "Se connecter avec le téléphone et le bon mot de passe.", "L’espace client s’ouvre (ou la page next). Le header affiche le nom ou les initiales.", B),
        ("2", "Se déconnecter, puis se reconnecter avec l’e-mail du même compte.", "La connexion aboutit de la même façon.", B),
        ("3", "Saisir un mot de passe faux cinq fois, puis tenter un sixième envoi sans cocher la case anti-robot.", "Chaque échec affiche une erreur. Au cinquième, la case apparaît. Le sixième envoi est refusé tant qu’elle n’est pas cochée.", B),
        ("4", "Tenter de se connecter avec un compte inscrit mais non activé.", "L’utilisateur est conduit vers la vérification OTP d’activation, sans accès à l’espace client.", B),
        ("5", "Depuis le header, ouvrir Se connecter, saisir des identifiants valides dans la fenêtre, puis ouvrir le menu compte et confirmer Se déconnecter.", "La fenêtre connecte et envoie vers l’espace client. La déconnexion affiche une confirmation, puis la page de connexion.", B),
    ],
)

add(
    "5.5",
    "Mot de passe oublié",
    MOD_CLIENT,
    "Réinitialiser le mot de passe à partir du téléphone du compte.",
    [
        "Un compte actif existe.",
        "Le téléphone du compte peut recevoir un SMS.",
    ],
    [
        "Parcours en quatre étapes : téléphone, code SMS, nouveau mot de passe, confirmation.",
        "Le code doit comporter 6 chiffres.",
        "Les deux saisies du nouveau mot de passe doivent être identiques et respecter la politique de mot de passe.",
        "Le lien Annuler et retourner à la connexion est disponible à chaque étape.",
    ],
    [
        ("1", "Depuis la connexion, ouvrir Mot de passe oublié ?, saisir le téléphone du compte et demander le code.", "L’étape Code de validation s’affiche avec le numéro rappelé.", B),
        ("2", "Saisir le code reçu puis Continuer.", "L’étape Nouveau mot de passe s’affiche. Un code incomplet est refusé.", B),
        ("3", "Saisir deux mots de passe différents, puis un couple identique et conforme.", "Le premier essai affiche que les mots de passe ne correspondent pas. Le second affiche Mot de passe réinitialisé !", B),
        ("4", "Cliquer Se Connecter, puis refaire le parcours et utiliser Annuler.", "La connexion accepte le nouveau mot de passe et refuse l’ancien. Annuler ramène à la connexion sans changer le mot de passe en cours.", B),
    ],
)

add(
    "5.6",
    "Consultation du catalogue",
    MOD_CATALOGUE,
    "Consulter les matchs et événements publiés, puis ouvrir une fiche.",
    [
        "Le catalogue contient au moins un match en vente et un événement culturel en vente.",
        "Une offre au statut Complet ou Bientôt en vente est disponible si le jeu de données le permet.",
    ],
    [
        "La page Événements titre le catalogue et indique le nombre d’offres affichées.",
        "Chaque carte montre le visuel, la date, l’heure, le lieu, un prix de départ et un badge de demande : En vente, Bientôt en vente, Forte demande, Dernières places ou Complet.",
        "Un match affiche les équipes. Un concert, spectacle ou conférence est présenté comme affiche.",
        "Le clic ouvre /evenement/{id}. Un identifiant inconnu affiche Événement introuvable et un retour catalogue.",
        "Le tunnel affiche le stepper : Choix des places, Panier, Paiement, Billet QR.",
    ],
    [
        ("1", "Ouvrir Événements dans le header.", "La liste s’affiche, le compteur est cohérent avec les cartes, et chaque carte porte date, lieu et badge.", B),
        ("2", "Ouvrir un match en vente.", "La fiche affiche compétition ou catégorie, titre, équipes le cas échéant, date, coup d’envoi, portes, stade et le plan de stade. Le stepper est à l’étape 1.", B),
        ("3", "Ouvrir un concert, un spectacle ou une conférence.", "La fiche affiche titre, dates, heure, lieu et l’affiche de réservation, sans le plan de stade sportif.", B),
        ("4", "Ouvrir une URL /evenement/ avec un identifiant inexistant.", "Le message Événement introuvable s’affiche, avec Retour au catalogue.", N),
    ],
)

add(
    "5.7",
    "Recherche et filtrage",
    MOD_CATALOGUE,
    "Réduire le catalogue par discipline, lieu, période, prix et tri.",
    [
        "Le catalogue contient des offres de villes, lieux et catégories différents.",
    ],
    [
        "Puces : Tous, Football, Concerts, Basketball, Spectacle, Festival, Conférence, plus Compétitions et Événements phares.",
        "Filtres : recherche texte, ville, stade ou salle, tri (date croissante, prix croissant, popularité), dates Du / Au, fourchette de prix en FCFA.",
        "La recherche du header et le champ Recherche du catalogue portent sur le titre, l’équipe ou l’artiste.",
        "Aucun résultat affiche un état vide et le bouton Réinitialiser les filtres.",
        "Les filtres principaux se reflètent dans l’URL afin de pouvoir partager la recherche.",
    ],
    [
        ("1", "Chercher le nom d’une équipe ou d’un artiste présent au catalogue.", "Seules les offres correspondantes restent. Le compteur suit le résultat.", B),
        ("2", "Activer la puce Concerts, puis Événements phares, puis Compétitions.", "Chaque puce restreint la liste à la discipline, aux phares ou aux compétitions. Tous revient à l’ensemble.", B),
        ("3", "Choisir une ville, un stade, une période Du / Au et une fourchette de prix, puis trier par prix croissant.", "La liste respecte tous les critères. Le premier prix affiché est le plus bas.", B),
        ("4", "Saisir un mot-clé sans correspondance.", "Le message Aucun événement trouvé s’affiche. Réinitialiser les filtres restaure la liste et vide l’URL de recherche.", N),
    ],
)

add(
    "5.8",
    "Choix des billets — match et stade",
    MOD_BILLETTERIE,
    "Choisir une tribune et, si le tarif est numéroté, un siège, puis le réserver.",
    [
        "Un match en vente possède une catégorie à placement libre et une catégorie numérotée avec des sièges libres.",
        "Le plafond par compte de la catégorie est connu.",
    ],
    [
        "Le sport s’achète sur le plan de stade. La sélection active rappelle la catégorie, le prix et le badge Réservable 10 min.",
        "Placement libre : la quantité est modifiable dans la limite du plafond et du stock.",
        "Siège numéroté : une ligne égale un siège. Le bouton Réserver reste inactif tant qu’aucun siège libre n’est choisi.",
        "Réserver ajoute la ligne au panier, met à jour le compteur du header et ouvre /panier.",
        "Si le siège est pris entre-temps, le portail propose des places équivalentes et n’enregistre pas le siège en conflit.",
        "Une catégorie sans stock ne propose pas de siège libre.",
    ],
    [
        ("1", "Sur un match, sélectionner une tribune à placement libre et augmenter la quantité dans la limite affichée.", "Le libellé indique Jauge libre et le maximum. Le total suit le prix unitaire multiplié par la quantité.", B),
        ("2", "Sélectionner une tribune numérotée sans choisir de siège, puis choisir un siège libre.", "Réserver est inactif au départ. Après choix, le siège (bloc, rang, numéro) apparaît dans la sélection et la quantité reste à 1.", B),
        ("3", "Cliquer Réserver sur une sélection valide.", "Un retour de vérification s’affiche, puis le panier contient la ligne. Le badge du panier augmente.", B),
        ("4", "Tenter de réserver un siège qui vient d’être pris par une autre session.", "Le message indique que le siège est pris et propose des places équivalentes. Le siège en conflit n’est pas ajouté.", B),
        ("5", "Ouvrir une catégorie dont le restant est à zéro.", "Aucun siège libre n’est proposé et la réservation de cette catégorie est impossible.", N),
    ],
)

add(
    "5.9",
    "Choix des billets — événement",
    MOD_BILLETTERIE,
    "Réserver un concert, un spectacle, un festival ou une conférence.",
    [
        "Un événement culturel est en vente, avec au moins un tarif.",
    ],
    [
        "La fiche événement utilise l’affiche et les niveaux de places, pas le plan de stade.",
        "La date de fin s’affiche lorsqu’elle existe. L’heure d’ouverture des portes est rappelée lorsqu’elle existe.",
        "Les règles de placement libre ou numéroté sont les mêmes que pour un match.",
        "Le billet reste nominatif, y compris en placement libre.",
    ],
    [
        ("1", "Ouvrir un concert ou un spectacle en vente.", "Le titre, la période, l’heure, le lieu et les niveaux de places s’affichent. Le plan 3D du stade n’est pas utilisé.", B),
        ("2", "Choisir un niveau à placement libre et réserver une quantité autorisée.", "La ligne est ajoutée au panier avec le bon libellé, le bon prix et la quantité.", B),
        ("3", "Si un tarif numéroté existe, choisir un siège puis réserver.", "Un seul siège est ajouté. Sans siège, Réserver reste inactif.", B),
    ],
)

add(
    "5.10",
    "Fenêtre de vente et file d’attente",
    MOD_BILLETTERIE,
    "Empêcher ou retarder l’achat selon la fenêtre de vente vue par le client.",
    [
        "Trois offres de test : vente non encore ouverte, vente fermée, vente ouverte avec file d’attente.",
        "Une offre sans fenêtre paramétrée reste achetable.",
    ],
    [
        "Sans fenêtre, l’ajout au panier reste autorisé.",
        "Fenêtre programmée ou hors dates : message « La vente n’est pas encore ouverte. »",
        "Fenêtre fermée : message « La billetterie est fermée pour cet événement. »",
        "File d’attente active : le visiteur non connecté doit se connecter. Une fois admis, la réservation continue. La position peut être affichée.",
    ],
    [
        ("1", "Sur une offre dont la vente n’est pas ouverte, cliquer Réserver.", "Aucun billet n’est ajouté. Le message indique que la vente n’est pas encore ouverte.", B),
        ("2", "Sur une offre dont la billetterie est fermée, cliquer Réserver.", "Aucun billet n’est ajouté. Le message indique que la billetterie est fermée.", B),
        ("3", "Sur une offre à file d’attente, réserver sans être connecté, puis recommencer une fois connecté.", "Sans session, le message demande de se connecter. Une fois connecté et admis, la ligne peut être ajoutée au panier.", B),
    ],
)

add(
    "5.11",
    "Gestion du panier",
    MOD_PANIER,
    "Consulter, modifier et conserver les places réservées avant paiement.",
    [
        "Le panier contient au moins une ligne à placement libre et, si possible, une ligne numérotée.",
    ],
    [
        "Le stepper est à l’étape Panier.",
        "Les places sont bloquées pendant le délai affiché (réservation garantie, de l’ordre de 10 minutes).",
        "Actualiser TTL recalcule les frais de service et prolonge le délai.",
        "La quantité se modifie seulement sur une jauge libre. Une ligne numérotée reste à un siège.",
        "Supprimer retire la ligne et libère la place.",
        "Le total affiche le sous-total, les frais de service et le total. Un panier vide propose le retour au catalogue.",
        "Le panier anonyme est conservé puis rattaché au compte à la connexion.",
    ],
    [
        ("1", "Ouvrir /panier avec des lignes.", "Chaque ligne montre l’événement, la catégorie, le siège s’il existe, la quantité et le montant. Le compte à rebours est visible.", B),
        ("2", "Augmenter puis diminuer la quantité d’une ligne libre, puis supprimer une ligne.", "Le montant et le badge panier suivent. La ligne supprimée disparaît. La quantité d’un siège numéroté ne se multiplie pas.", B),
        ("3", "Cliquer Actualiser TTL.", "Un message confirme le recalcul des frais et la prolongation. Le compte à rebours repart.", B),
        ("4", "Vider le panier jusqu’à la dernière ligne.", "L’état vide s’affiche avec un accès au catalogue. Le badge panier disparaît.", N),
        ("5", "Laisser expirer le délai sans actualiser, puis revenir au panier.", "Les places ne sont plus garanties. Le paiement de ces lignes n’est plus possible sans les sélectionner de nouveau.", B),
    ],
)

add(
    "5.12",
    "Nomination du porteur",
    MOD_PANIER,
    "Nommer le titulaire de chaque billet avant de payer.",
    [
        "Le panier contient au moins une ligne.",
        "Un compte connecté possède au moins un bénéficiaire favori.",
    ],
    [
        "Deux modes : Moi-même et Un proche (tiers).",
        "Le nom et un téléphone d’au moins 8 chiffres sont obligatoires.",
        "Moi-même reprend le nom et le téléphone du compte connecté.",
        "Un proche peut être choisi dans le carnet de bénéficiaires.",
        "Sans session, Payer enregistre le porteur puis ouvre la connexion avec retour vers /paiement.",
    ],
    [
        ("1", "Connecté, laisser Moi-même et cliquer Payer.", "Le nom et le téléphone du compte sont proposés. Le paiement s’ouvre sans message sur le porteur.", B),
        ("2", "Choisir Un proche, vider le téléphone et cliquer Payer.", "Le message exige le nom et le téléphone du porteur. L’utilisateur reste sur le panier.", B),
        ("3", "Choisir un bénéficiaire enregistré, vérifier nom et téléphone, puis payer.", "Les champs se remplissent. Le paiement s’ouvre avec ce porteur.", B),
        ("4", "Sans être connecté, renseigner un porteur valide et cliquer Payer, puis se connecter.", "La connexion s’ouvre avec retour paiement. Après connexion, le panier est toujours là et la page Paiement s’affiche.", B),
    ],
)

add(
    "5.13",
    "Paiement",
    MOD_PAIEMENT,
    "Lancer le règlement d’une commande sur la passerelle NGSER.",
    [
        PREREQ_CLIENT_CONNECTED,
        "Le panier a un porteur nommé et un total supérieur à zéro.",
        "La passerelle de l’environnement de recette est joignable, ou le profil de paiement simulé est actif.",
    ],
    [
        "La page Paiement ne propose pas de choisir Orange Money, MTN ou carte. Ce choix se fait sur la passerelle NGSER.",
        "Le bouton affiche le montant total en FCFA.",
        "La commande reste en attente tant que la notification de la passerelle n’a pas confirmé le succès.",
        "Si la passerelle renvoie une URL de paiement et que le statut n’est pas déjà réussi, le navigateur ouvre cette URL.",
        "Un paiement déjà réussi envoie vers la confirmation.",
        "La page est réservée au client connecté.",
    ],
    [
        ("1", "Depuis le panier, arriver sur Paiement.", "Le stepper est à l’étape 3. Le bloc Session de paiement NGSER, le montant et Confirmer et Payer sont affichés. Aucun sélecteur de wallet n’est sur cette page.", B),
        ("2", "Cliquer Confirmer et Payer.", "Le libellé passe à Connexion passerelle NGSER. Le navigateur ouvre la page de paiement, ou la confirmation si le paiement est déjà réussi.", B),
        ("3", "Ouvrir /paiement sans être connecté.", "L’accès est refusé et la connexion est demandée. Aucune commande n’est créée pour un anonyme.", B),
    ],
)

add(
    "5.14",
    "Échec, attente et reprise du paiement",
    MOD_PAIEMENT,
    "Informer le client si le paiement échoue ou attend la confirmation, et lui permettre de reprendre.",
    [
        "Une commande en attente existe.",
        "L’environnement permet de simuler un échec et une confirmation tardive.",
    ],
    [
        "Succès, échec et attente sont trois états distincts de la confirmation.",
        "L’échec propose Réessayer le paiement sur la même commande.",
        "L’attente indique que la notification opérateur n’est pas arrivée et propose Actualiser le statut.",
        "Dans l’espace client, une commande en attente a l’action Payer.",
        "Un second paiement n’est pas proposé pour une commande déjà payée.",
    ],
    [
        ("1", "Conclure un paiement refusé ou annulé par l’opérateur.", "La confirmation affiche Paiement non abouti. Le QR n’est pas actif. Réessayer le paiement rouvre la commande en attente.", B),
        ("2", "Revenir au portail avant la notification de succès et cliquer Actualiser le statut.", "L’écran affiche Paiement en cours de confirmation. L’actualisation interroge le statut. Au succès, le billet et le QR apparaissent.", B),
        ("3", "Ouvrir l’onglet Commandes d’une commande en attente, puis celui d’une commande payée.", "La commande en attente propose Payer. La commande payée n’a pas cette action.", B),
    ],
)

add(
    "5.15",
    "Confirmation et émission du billet",
    "MODULE BILLET ÉLECTRONIQUE",
    "Remettre au client un e-billet exploitable après un paiement confirmé.",
    [
        "Un paiement vient d’être confirmé.",
        "Le compte a un téléphone.",
    ],
    [
        "Le succès affiche le billet : événement, date, lieu, catégorie, titulaire, prix, code et QR.",
        "Le QR n’est montré qu’après confirmation. Avant cela, l’emplacement indique que le QR attend la validation.",
        "Le PDF se télécharge depuis la confirmation.",
        "Transférer ouvre la page de transfert. Les liens mènent à l’espace client et au catalogue.",
        "Le texte rappelle que le QR est dynamique et qu’il doit être présenté lisible au contrôle.",
    ],
    [
        ("1", "Terminer un paiement réussi.", "Le bandeau de succès s’affiche, le téléphone du client est rappelé, et le billet montre titre, lieu, catégorie, titulaire, prix et code.", B),
        ("2", "Contrôler la zone QR.", "Une image QR est visible et le statut indique que le billet est prêt pour le contrôle. Aucun QR n’est affiché sur un paiement échoué ou en attente.", B),
        ("3", "Cliquer PDF.", "Un fichier PDF du billet se télécharge. Une erreur explicite s’affiche si le fichier est indisponible.", B),
        ("4", "Cliquer Transférer, puis Voir mes billets, puis Retourner au calendrier.", "Les trois destinations s’ouvrent : transfert, espace client, catalogue.", N),
    ],
)

add(
    "5.16",
    "Mes billets",
    MOD_ESPACE_CLIENT,
    "Retrouver, présenter, télécharger et renvoyer un billet.",
    [
        PREREQ_CLIENT_CONNECTED,
        "Il possède des billets actif, utilisé, expiré et transféré si le jeu de données le permet.",
    ],
    [
        "L’espace client s’ouvre sur l’onglet Billets.",
        "Filtres : Actifs, Utilisés, Expirés, Transférés.",
        "Une carte montre le numéro, le statut, l’événement, la date, le lieu, la catégorie, la porte et le siège.",
        "QR dynamique Live ouvre le QR du billet. PDF télécharge le billet.",
        "Renvoyer et Transférer n’apparaissent que sur un billet actif qui n’a pas déjà été transféré.",
        "Un billet transféré indique le destinataire.",
    ],
    [
        ("1", "Ouvrir Mon espace.", "Les billets actifs s’affichent. Les filtres Actifs, Utilisés, Expirés et Transférés changent la liste sans mélanger les statuts.", B),
        ("2", "Ouvrir QR dynamique Live sur un billet actif.", "Une fenêtre affiche le QR et son délai de validité. Le QR d’un billet transféré, utilisé ou expiré n’est pas proposé comme billet d’entrée courant.", B),
        ("3", "Télécharger le PDF, puis cliquer Renvoyer.", "Le PDF se télécharge. Renvoyer confirme l’envoi. Le billet reste actif.", B),
        ("4", "Afficher un billet déjà transféré.", "Le statut Transféré et le destinataire sont visibles. Les actions Transférer et Renvoyer ne sont pas proposées.", B),
    ],
)

add(
    "5.17",
    "Commandes et paiements",
    MOD_ESPACE_CLIENT,
    "Consulter l’historique des commandes et des paiements.",
    [
        "Le client a au moins une commande payée et, si possible, une commande en attente.",
    ],
    [
        "L’onglet Commandes liste le numéro, l’événement, le nombre de places, le total, le moyen de paiement et le statut.",
        "Les statuts visibles distinguent au minimum Payée et En attente.",
        "L’onglet Paiements liste les transactions liées, avec leur statut.",
        "Le client ne voit que ses propres commandes.",
    ],
    [
        ("1", "Ouvrir l’onglet Commandes.", "Les commandes du compte s’affichent avec référence, événement, places, montant en FCFA et statut.", B),
        ("2", "Ouvrir l’onglet Paiements.", "Les paiements du compte s’affichent avec montant et statut. Une liste vide reste explicite s’il n’y a aucun paiement.", B),
        ("3", "Se connecter avec un second client.", "Les commandes et paiements du premier client ne sont pas visibles.", B),
    ],
)

add(
    "5.18",
    "Bénéficiaires",
    MOD_ESPACE_CLIENT,
    "Tenir le carnet des porteurs utilisés lors d’un achat ou d’un transfert.",
    [
        PREREQ_CLIENT_CONNECTED,
        "Le carnet contient moins de 20 fiches.",
    ],
    [
        "Champs obligatoires : prénom, nom, téléphone. L’e-mail est facultatif.",
        "Plafond : 20 bénéficiaires. Un seul favori par compte.",
        "Une fiche se crée, se modifie et se supprime depuis l’onglet Bénéficiaires.",
        "Le favori est proposé en premier lors du choix Un proche dans le panier.",
    ],
    [
        ("1", "Ajouter un bénéficiaire complet et le marquer favori.", "La fiche apparaît avec l’étoile favori. Le texte de plafond 20 et d’un seul favori est visible.", B),
        ("2", "Ajouter un second favori.", "Un seul favori reste actif. L’autre fiche perd le statut favori.", B),
        ("3", "Modifier le téléphone d’une fiche, puis la supprimer.", "La modification est visible. Après suppression, la fiche disparaît de la liste et du choix rapide du panier.", B),
        ("4", "Tenter de dépasser 20 fiches lorsque le plafond est atteint.", "L’ajout est refusé avec un message explicite. La liste reste à 20.", N),
    ],
)

add(
    "5.19",
    "Profil et changement de téléphone",
    MOD_ESPACE_CLIENT,
    "Mettre à jour la fiche client et changer le téléphone par OTP.",
    [
        PREREQ_CLIENT_CONNECTED,
        "Le téléphone actuel peut recevoir un SMS.",
    ],
    [
        "La fiche se consulte en lecture, puis passe en édition via Modifier.",
        "Champs éditables : nom complet, téléphone, e-mail facultatif, ville, date de naissance, photo.",
        "Changer le téléphone exige le code SMS reçu sur le numéro actuel avant d’enregistrer le nouveau.",
        "Enregistrer confirme Informations mises à jour. Annuler restaure les valeurs précédentes.",
        "Le menu Modifier mes informations ouvre cet onglet.",
        "La suppression de compte n’est pas proposée dans cet écran.",
    ],
    [
        ("1", "Ouvrir Paramètres du Profil, cliquer Modifier, changer la ville et la date de naissance, puis Enregistrer.", "Les champs deviennent éditables. Le message de succès s’affiche et les nouvelles valeurs restent après rechargement.", B),
        ("2", "Modifier le téléphone et enregistrer.", "Un champ Code SMS reçu sur votre téléphone actuel apparaît. Sans code valide, le numéro ne change pas. Avec le code, le nouveau numéro s’affiche dans le header et le profil.", B),
        ("3", "Modifier le nom, puis cliquer Annuler.", "Les valeurs reviennent à celles enregistrées. Aucune sauvegarde n’est envoyée.", N),
    ],
)

add(
    "5.20",
    "Notifications",
    MOD_ESPACE_CLIENT,
    "Régler les canaux de notification et lire la boîte in-app.",
    [
        PREREQ_CLIENT_CONNECTED,
        "Le navigateur peut accepter ou refuser les notifications.",
    ],
    [
        "Canaux réglables : notifications push, SMS, e-mail, confirmation d’achat, rappels, alertes.",
        "La boîte in-app liste les notifications reçues. Une liste vide affiche Aucune notification pour le moment.",
        "Une notification non lue se marque lue au clic. Tout marquer lu s’applique à la liste.",
        "Si le push est activé alors que le navigateur le refuse, un message demande d’autoriser les notifications.",
    ],
    [
        ("1", "Ouvrir l’onglet Notifications et décocher puis recocher E-mail et Rappels.", "Les cases conservent l’état choisi après avoir quitté l’onglet et y revenir.", N),
        ("2", "Activer Notifications push dans un navigateur qui les bloque.", "Un message demande d’autoriser les notifications. Le reste de l’espace client reste utilisable.", N),
        ("3", "Ouvrir une notification non lue, puis Tout marquer lu.", "La notification ouverte passe en lu. Toute la liste passe en lu et le bouton n’a plus d’éléments non lus à traiter.", B),
    ],
)

add(
    "5.21",
    "Transfert d’un billet",
    MOD_TRANSFERT,
    "Céder gratuitement un billet actif à un proche et pouvoir annuler tant qu’il n’est pas accepté.",
    [
        "Le client possède un billet actif jamais transféré.",
        "Un second téléphone, distinct du sien, sert de destinataire.",
    ],
    [
        "La page liste les billets actifs. Le carnet de bénéficiaires peut préremplir le destinataire.",
        "Téléphone obligatoire, e-mail facultatif. La case de confirmation définitive est obligatoire.",
        "Le transfert est gratuit, unique par billet, et possible jusqu’au début de l’événement.",
        "Tant que le statut est EN_ATTENTE, l’émetteur peut copier le lien d’invitation et annuler.",
        "Après acceptation, l’ancien QR est invalidé et le billet d’origine passe à Transféré.",
    ],
    [
        ("1", "Ouvrir Transférer depuis un billet actif sans cocher la confirmation, puis valider.", "Le bouton reste inactif tant que la case n’est pas cochée.", B),
        ("2", "Renseigner nom et téléphone du destinataire, cocher la confirmation et valider.", "Le succès s’affiche. L’historique montre le transfert EN_ATTENTE, le téléphone destinataire et le lien d’invitation.", B),
        ("3", "Copier le lien, puis annuler le transfert.", "Le lien est copié. Après annulation, le statut n’est plus en attente et le billet redevient transférable.", B),
        ("4", "Refaire un transfert et le faire accepter par le destinataire.", "Le billet d’origine passe à Transféré. Transférer n’est plus proposé. L’ancien QR ne sert plus d’accès.", B),
    ],
)

add(
    "5.22",
    "Réception d’une invitation",
    MOD_TRANSFERT,
    "Permettre au destinataire de récupérer le billet, avec ou sans compte.",
    [
        "Un transfert EN_ATTENTE possède un lien /transferts/invitation/{token}.",
        "Un jeton expiré, annulé ou déjà traité est disponible.",
    ],
    [
        "La page publique montre l’offre, le téléphone masqué et le statut.",
        "Un destinataire déjà connecté accepte le billet, qui apparaît dans son espace.",
        "Sans compte, il crée un compte : prénom, nom, mot de passe, confirmation, CGV. Le téléphone destinataire est figé.",
        "Un jeton invalide affiche Invitation indisponible.",
        "Un transfert déjà traité ne peut pas être accepté une seconde fois.",
        "Le billet émis est nominatif et gratuit. Le QR de l’émetteur est révoqué.",
    ],
    [
        ("1", "Ouvrir le lien d’invitation dans une session non connectée.", "La page indique qu’un billet a été envoyé, avec l’offre, le numéro masqué et le statut EN_ATTENTE.", B),
        ("2", "Créer le compte depuis l’invitation avec un mot de passe conforme et les CGV.", "Le compte est créé sur le téléphone du transfert. Le message Billet récupéré avec succès s’affiche et le billet est dans l’espace client.", B),
        ("3", "Avec un autre transfert, ouvrir le lien déjà connecté sur le bon compte et cliquer Accepter le billet maintenant.", "Le billet est émis au nom du compte connecté. L’émetteur voit le transfert effectué.", B),
        ("4", "Rouvrir un lien annulé, expiré ou déjà accepté.", "Invitation indisponible, ou message indiquant que le transfert a déjà été traité. Aucun second billet n’est créé.", B),
    ],
)

add(
    "5.23",
    "Infos pratiques",
    MOD_CLIENT,
    "Consulter les informations utiles avant et après l’achat.",
    [
        "Le portail est accessible.",
    ],
    [
        "La page Infos contient : Accès aux sites, Objets interdits, Foire aux questions, Conditions générales de vente, Politique de confidentialité, Remboursements.",
        "La FAQ rappelle le compte vérifié par SMS, la réservation du panier d’environ 10 minutes et l’affichage des frais avant paiement.",
        "Les CGV rappellent le billet nominatif, le transfert limité et l’interdiction de revente payante.",
        "Le support est joignable à support-ticket@ngser.com.",
        "Le lien CGV de l’inscription ouvre cette page.",
    ],
    [
        ("1", "Ouvrir Infos depuis le header.", "Les six rubriques sont lisibles, dans l’ordre, avec le lien de support et le retour catalogue.", N),
        ("2", "Depuis l’inscription, ouvrir le lien des conditions générales.", "La page Infos s’ouvre. Le visiteur peut revenir à la création de compte.", N),
        ("3", "Lire la rubrique Remboursements.", "Le texte indique qu’une annulation d’événement est remboursée vers le moyen d’origine et qu’une demande se suit dans les commandes ou auprès du support. Aucun bouton de remboursement client n’est attendu sur cette page.", N),
    ],
)


def main():
    doc = Document()
    section = doc.sections[0]
    section.orientation = 1  # landscape placeholder, set explicitly below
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
    r = hp.add_run("NGTICKET  ·  Cahier de recette frontoffice web  ·  v1.1")
    set_run(r, 9, False, NAVY)

    footer = section.footer
    footer.is_linked_to_previous = False
    fp = footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = fp.add_run("Document de recette utilisateur — portail public uniquement. Hors back-office, contrôle d’accès et supervision.")
    set_run(r, 8, False, SLATE)

    p(doc, "NGTICKET", 14, True, NAVY, 0, align=WD_ALIGN_PARAGRAPH.CENTER)
    p(doc, "CAHIER DE RECETTE", 26, True, NAVY, 0, align=WD_ALIGN_PARAGRAPH.CENTER)
    p(doc, "Frontoffice web — billetterie stade et événements", 14, False, SLATE, 8, align=WD_ALIGN_PARAGRAPH.CENTER)
    p(doc, "Version 1.1  ·  30 octobre 2026", 11, False, SLATE, 10, align=WD_ALIGN_PARAGRAPH.CENTER)

    p(doc, "Objet", 12, True, NAVY, 2)
    p(
        doc,
        "Ce document décrit les scénarios de recette du portail public NGTICKET : création de compte, catalogue, choix des places, panier, paiement, e-billet, espace client et transfert. Il est établi à partir du cahier v1.0 d’août 2026 et recalé sur le frontoffice web livré. Il ne couvre ni le back-office, ni l’application de contrôle d’accès, ni la supervision du jour J.",
    )
    p(doc, "Statut", 12, True, NAVY, 2)
    p(doc, "En cours d’élaboration. Les colonnes Statut, Date, Anomalie et Type sont à renseigner pendant l’exécution.")

    p(doc, "Validation", 12, True, NAVY, 2)
    simple_table(
        doc,
        ["Rôle", "Nom", "Date", "Visa"],
        [
            ["Chef de produit NGSER", "", "", ""],
            ["Responsable de la recette", "", "", ""],
            ["Maîtrise d’ouvrage", "", "", ""],
        ],
        [7, 8, 5, 6.3],
    )

    p(doc, "Révisions", 12, True, NAVY, 2)
    simple_table(
        doc,
        ["Version", "Date", "Auteur", "Objet"],
        [
            ["1.0", "Août 2026", "NGSER", "Création à partir du cahier des charges, tous modules confondus."],
            [
                "1.1",
                "30 octobre 2026",
                "NGSER",
                "Restriction au frontoffice web et alignement des cas de test sur les parcours réellement livrés.",
            ],
        ],
        [2.5, 3.5, 3, 17.3],
    )

    h(doc, "1  Périmètre", 1)
    p(
        doc,
        "La recette porte sur le portail web responsive, utilisé au navigateur sur ordinateur, tablette et téléphone. Une application mobile native n’est pas dans ce périmètre.",
    )
    p(doc, "Parcours inclus", 11, True, space_after=2)
    bullets(
        doc,
        [
            "Accueil, navigation et page Infos.",
            "Compte client : inscription, OTP, connexion, déconnexion, mot de passe oublié.",
            "Catalogue, recherche et fiches match ou événement.",
            "Choix des places, file d’attente côté client, panier et nomination du porteur.",
            "Paiement via la passerelle NGSER, échec, attente et reprise.",
            "E-billet : QR dynamique, PDF, renvoi.",
            "Espace client : billets, commandes, paiements, bénéficiaires, profil, notifications.",
            "Transfert nominatif gratuit et récupération par le destinataire.",
        ],
    )
    p(doc, "Hors périmètre — retiré de la v1.0", 11, True, space_before=6, space_after=2)
    bullets(
        doc,
        [
            "Connexion agent, scan, motifs de refus au contrôle, mode hors ligne, sortie et ré-entrée.",
            "Paramétrage des compétitions, matchs, événements, lieux, zones, portes, catégories, quotas, fenêtres de vente et invitations protocolaires.",
            "Recherche de commandes côté SAV, renvoi ou remboursement déclenché par un administrateur.",
            "Centre de supervision, heatmap, entrées par porte et gestion d’incident le jour J.",
            "Case d’abonnement aux actualités : absente du formulaire d’inscription.",
            "Sélecteur Orange Money, MTN MoMo ou carte sur la page Paiement du portail : le choix se fait sur la passerelle.",
            "Suppression du compte : citée dans Infos, non proposée dans les paramètres du profil. Ne pas la tester comme un parcours disponible.",
            "Pastilles de force du mot de passe : le portail affiche la règle en texte, pas un indicateur visuel de force.",
        ],
    )

    h(doc, "2  Ce que la recette vérifie", 1)
    p(
        doc,
        "Chaque scénario vérifie un parcours visible par le client, de bout en bout, avec les données du jeu de recette. La conformité du frontoffice est établie lorsque les cas bloquants sont au statut OK. Un écart d’affichage sans blocage de parcours est non bloquant.",
    )
    bullets(
        doc,
        [
            "Le libellé, le message et la destination attendus sont ceux du portail livré, pas ceux d’une maquette antérieure.",
            "Les montants sont en FCFA. Les frais de service sont visibles avant le paiement.",
            "Un billet n’est émis avec QR qu’après confirmation du paiement.",
            "Le téléphone est l’identifiant principal. L’e-mail reste facultatif, sauf lorsqu’il sert aussi à se connecter s’il a été renseigné.",
        ],
    )

    h(doc, "3  Organisation", 1)
    p(
        doc,
        "Le responsable de la recette exécute les scénarios dans l’ordre du plan, renseigne les fiches et qualifie les anomalies avec la maîtrise d’ouvrage. La correction et la livraison des correctifs restent du ressort de l’équipe technique. Une fiche incomplète est suspendue jusqu’à obtention du parcours, du compte de test et de la capture utiles.",
    )

    h(doc, "4  Plan de test", 1)
    p(doc, "L’ordre du tableau est l’ordre d’exécution. Le total compte les cas décrits au chapitre 5.", 11, False, None, 6)

    plan_rows = []
    total = 0
    for code, name, _module, _but, _pr, _rules, cases in SCENARIOS:
        total += len(cases)
        plan_rows.append([code, name, str(len(cases)), "À réaliser", ""])
    plan_rows.append(["", "TOTAL", str(total), "", ""])
    simple_table(
        doc,
        ["Code", "Scénario", "Cas", "Statut", "Date des tests"],
        plan_rows,
        [2.2, 12.5, 2.2, 4.5, 5.9],
    )

    h(doc, "5  Scénarios de test", 1)
    p(
        doc,
        "Criticité : BLOQUANT si le parcours client principal est empêché ou si le résultat est inexploitable. NON BLOQUANT si un contournement existe ou si l’écart est limité à l’information affichée.",
    )

    for item in SCENARIOS:
        scenario(doc, *item)

    h(doc, "6  Sévérité des anomalies", 1)
    p(doc, "La criticité du cas de test ne remplace pas la sévérité de l’anomalie constatée. La sévérité se qualifie ainsi :")
    bullets(
        doc,
        [
            "S1 — le portail est inutilisable, ou plus aucun achat ne peut aboutir.",
            "S2 — une fonction client est bloquée ou produit un résultat inexploitable : compte impossible à activer, panier perdu, paiement confirmé sans billet, QR encore valide après transfert.",
            "S3 — la fonction reste utilisable avec un contournement, sans perte de commande ni de billet.",
            "S4 — écart de libellé, d’alignement ou de confort, sans effet sur l’achat ni sur le billet.",
        ],
    )
    p(
        doc,
        "Une anomalie S1 ou S2 ouverte sur un cas bloquant empêche d’accepter le frontoffice. Les S3 et S4 peuvent être différées d’un commun accord, à condition d’être tracées.",
        space_before=6,
    )

    p(doc, "Nom et prénoms :", 11, False, None, 2, 18)
    p(doc, "Date :", 11, False, None, 2)
    p(doc, "Visa :", 11, False, None, 2)

    doc.save(OUT)
    print(OUT)
    print("scenarios", len(SCENARIOS), "cases", total)


if __name__ == "__main__":
    main()
