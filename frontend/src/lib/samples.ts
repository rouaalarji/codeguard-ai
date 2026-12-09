/** Exemple volontairement vulnerable pour la demo (comme backend/samples/vulnerable.py). */
export const VULNERABLE_PYTHON_SAMPLE = `import hashlib
import os
import pickle
import subprocess

PASSWORD = "SuperSecret123"


def get_user(cursor, name):
    query = "SELECT * FROM users WHERE name = '" + name + "'"
    cursor.execute(query)


def run(cmd):
    subprocess.call(cmd, shell=True)


def load(data):
    return pickle.loads(data)


def hash_password(p):
    return hashlib.md5(p.encode()).hexdigest()


def calc(expression):
    unused = 42
    return eval(expression)
`;
