"""Recommandations PRÉDÉFINIES (mode démo, sans clé API).

Ce ne sont PAS des réponses de l'IA : elles sont écrites à la main pour les règles
les plus courantes de Bandit et Ruff. L'interface doit l'indiquer clairement.
"""

RULE_RECOMMENDATIONS: dict[str, str] = {
    "B105": "Ne mets jamais un mot de passe dans le code. Lis-le depuis une variable d'environnement : PASSWORD = os.environ['APP_PASSWORD'].",
    "B106": "Ne passe pas de mot de passe en dur dans un appel de fonction. Utilise une variable d'environnement ou un gestionnaire de secrets.",
    "B107": "Ne mets pas de mot de passe comme valeur par défaut d'un paramètre. Demande-le explicitement ou lis-le depuis l'environnement.",
    "B608": "Évite de construire une requête SQL par concaténation (risque d'injection SQL). Utilise une requête paramétrée : cursor.execute('SELECT * FROM users WHERE name = %s', (name,)).",
    "B602": "N'utilise pas shell=True avec une entrée non fiable (injection de commande). Passe une liste d'arguments : subprocess.run(['ls', '-l'], check=True).",
    "B605": "Évite os.system() et les commandes shell avec des données externes. Utilise subprocess.run avec une liste d'arguments, sans shell=True.",
    "B301": "pickle peut exécuter du code arbitraire à la désérialisation. N'ouvre jamais des données pickle non fiables ; préfère JSON.",
    "B307": "eval() exécute du code arbitraire. Pour lire une valeur littérale, utilise ast.literal_eval() ; sinon évite eval.",
    "B324": "MD5 et SHA-1 sont faibles. Pour hacher des mots de passe, utilise bcrypt ou argon2 ; pour une empreinte de fichier, SHA-256 (hashlib.sha256).",
    "B311": "Le module random n'est pas cryptographiquement sûr. Pour des tokens ou des mots de passe, utilise le module secrets.",
    "B506": "yaml.load() peut exécuter du code. Utilise yaml.safe_load().",
    "B501": "Ne désactive pas la vérification des certificats TLS (verify=False). Laisse verify=True.",
    "B201": "Ne lance pas Flask avec debug=True en production (la console Werkzeug est exploitable).",
    "B101": "assert est supprimé avec python -O : ne l'utilise pas pour valider des données ou la sécurité. Lève une exception explicite.",
    "B110": "Un « except: pass » cache les erreurs. Capture une exception précise et journalise-la.",
    "B403": "Importer pickle est un avertissement : assure-toi de ne jamais désérialiser de données non fiables.",
    "B404": "Importer subprocess est un avertissement : vérifie que les arguments ne viennent pas directement de l'utilisateur.",
    "F401": "Supprime l'import inutilisé pour garder le code propre.",
    "F841": "Supprime la variable inutilisée ou utilise-la.",
    "F821": "Ce nom n'est pas défini : erreur d'exécution probable (NameError). Vérifie l'orthographe ou l'import.",
    "B006": "Ne mets pas une liste ou un dictionnaire comme valeur par défaut (il est partagé entre les appels). Utilise None, puis crée l'objet dans la fonction.",
    "E722": "Évite « except: » sans type. Capture une exception précise (par exemple except ValueError).",
    "E711": "Compare avec None en utilisant « is None » ou « is not None ».",
    "E712": "Ne compare pas avec True ou False par ==. Écris simplement « if valeur: ».",
}


def recommendation_for(rule_id: str | None, reference: str | None = None) -> str:
    if rule_id and rule_id in RULE_RECOMMENDATIONS:
        return "[Démo] " + RULE_RECOMMENDATIONS[rule_id]
    extra = f" Voir : {reference}" if reference else ""
    return f"[Démo] Pas de recommandation prédéfinie pour la règle {rule_id or 'inconnue'}.{extra}"
