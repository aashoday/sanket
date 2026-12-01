import sanket


def test_package_expose_version() -> None:
    assert isinstance(sanket.__version__, str)
    assert sanket.__version__
