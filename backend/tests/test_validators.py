import pytest

from app.utils.validators import (
    ValidationError,
    decode_upload,
    language_from_filename,
    normalize_language,
    sanitize_filename,
    sanitize_project_name,
    validate_code_text,
)


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("../../etc/passwd.py", "passwd.py"),
        ("..\\..\\windows\\system32\\evil.py", "evil.py"),
        ("C:\\Users\\x\\app.py", "app.py"),
        ("/etc/shadow", "shadow"),
        (".hidden.py", "hidden.py"),
        ("mon fichier (1).py", "mon_fichier__1_.py"),
        ("", "upload"),
        (None, "upload"),
    ],
)
def test_sanitize_filename_blocks_path_traversal(raw, expected):
    assert sanitize_filename(raw) == expected


def test_sanitize_filename_is_never_a_path():
    for raw in ["../../x.py", "a/b/c.py", "..\\..\\y.py"]:
        name = sanitize_filename(raw)
        assert "/" not in name and "\\" not in name and ".." not in name


def test_normalize_language_aliases_and_rejection():
    assert normalize_language("PY") == "python"
    assert normalize_language(" TypeScript ") == "typescript"
    with pytest.raises(ValidationError):
        normalize_language("cobol")


def test_language_from_filename():
    assert language_from_filename("Main.java") == "java"
    assert language_from_filename("app.TSX") == "typescript"
    with pytest.raises(ValidationError) as exc:
        language_from_filename("virus.exe")
    assert exc.value.status_code == 415


def test_decode_upload_rejects_binary_and_non_utf8_and_big():
    with pytest.raises(ValidationError) as e1:
        decode_upload(b"abc\x00def", 1000)
    assert e1.value.status_code == 415
    with pytest.raises(ValidationError) as e2:
        decode_upload("é".encode("latin-1") * 3, 1000)
    assert e2.value.status_code == 415
    with pytest.raises(ValidationError) as e3:
        decode_upload(b"x" * 1001, 1000)
    assert e3.value.status_code == 413
    assert decode_upload("print('é')".encode("utf-8"), 1000) == "print('é')"


def test_validate_code_text_rules():
    with pytest.raises(ValidationError):
        validate_code_text("   \n ", 1000)
    with pytest.raises(ValidationError):
        validate_code_text("a" * 2000, 1000)
    assert validate_code_text("x = 1", 1000) == "x = 1"


def test_sanitize_project_name():
    assert sanitize_project_name(None) == "Sans titre"
    assert sanitize_project_name("  Mon\x00 projet\n ") == "Mon projet"
    assert len(sanitize_project_name("a" * 500)) == 200
