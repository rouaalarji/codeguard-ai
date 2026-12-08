"""Recommandations PREDEFINIES (mode demo, sans cle API).

Ce ne sont PAS des reponses de l'IA: elles sont ecrites a la main pour les regles
les plus courantes de Bandit et Ruff. L'interface doit l'indiquer clairement.
"""

RULE_RECOMMENDATIONS: dict[str, str] = {
    "B105": "Ne mets jamais un mot de passe dans le code. Lis-le depuis une variable d'environnement: PASSWORD = os.environ['APP_PASSWORD'].",
    "B106": "Ne passe pas de mot de passe en dur dans un appel de fonction. Utilise une variable d'environnement ou un gestionnaire de secrets.",
    "B107": "Ne mets pas de mot de passe comme valeur par defaut d'un parametre. Demande-le explicitement ou lis-le depuis l'environnement.",
    "B608": "Evite de construire une requete SQL par concatenation (risque d'injection SQL). Utilise une requete parametree: cursor.execute('SELECT * FROM users WHERE name = %s', (name,)).",
    "B602": "N'utilise pas shell=True avec une entree non fiable (injection de commande). Passe une liste d'arguments: subprocess.run(['ls', '-l'], check=True).",
    "B605": "Evite os.system() / les commandes shell avec des donnees externes. Utilise subprocess.run avec une liste d'arguments, sans shell=True.",
    "B301": "pickle peut executer du code arbitraire a la deserialisation. N'ouvre jamais des donnees pickle non fiables; prefere JSON.",
    "B307": "eval() execute du code arbitraire. Pour lire une valeur litterale, utilise ast.literal_eval(); sinon evite eval.",
    "B324": "MD5 et SHA-1 sont faibles. Pour hacher des mots de passe utilise bcrypt/argon2; pour une empreinte de fichier, SHA-256 (hashlib.sha256).",
    "B311": "Le module random n'est pas cryptographiquement sur. Pour des tokens ou mots de passe, utilise le module secrets.",
    "B506": "yaml.load() peut executer du code. Utilise yaml.safe_load().",
    "B501": "Ne desactive pas la verification des certificats TLS (verify=False). Laisse verify=True.",
    "B201": "Ne lance pas Flask avec debug=True en production (console Werkzeug exploitable).",
    "B101": "assert est supprime avec python -O: ne l'utilise pas pour valider des donnees ou la securite. Leve une exception explicite.",
    "B110": "Un 'except: pass' cache les erreurs. Capture une exception precise et journalise-la.",
    "B403": "Importer pickle est un avertissement: assure-toi de ne jamais deserialiser de donnees non fiables.",
    "B404": "Importer subprocess est un avertissement: verifie que les arguments ne viennent pas directement de l'utilisateur.",
    "F401": "Supprime l'import inutilise pour garder le code propre.",
    "F841": "Supprime la variable inutilisee ou utilise-la.",
    "F821": "Ce nom n'est pas defini: erreur d'execution probable (NameError). Verifie l'orthographe ou l'import.",
    "B006": "Ne mets pas une liste ou un dictionnaire comme valeur par defaut (partage entre appels). Utilise None puis cree l'objet dans la fonction.",
    "E722": "Evite 'except:' sans type. Capture une exception precise (ex: except ValueError).",
    "E711": "Compare avec None en utilisant 'is None' / 'is not None'.",
    "E712": "Ne compare pas avec True/False par ==. Ecris simplement 'if valeur:'.",
}


def recommendation_for(rule_id: str | None, reference: str | None = None) -> str:
    if rule_id and rule_id in RULE_RECOMMENDATIONS:
        return "[Demo] " + RULE_RECOMMENDATIONS[rule_id]
    extra = f" Voir: {reference}" if reference else ""
    return f"[Demo] Pas de recommandation predefinie pour la regle {rule_id or 'inconnue'}.{extra}"
