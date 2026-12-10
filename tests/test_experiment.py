import math

import pytest

from sanket.experiment import mean_and_std


def test_mean_and_std_of_three_values() -> None:
    # mean 0.9, squared distances 0.01 + 0 + 0.01 = 0.02, so std = sqrt(0.02 / 2) = 0.1
    mean, std = mean_and_std([0.8, 0.9, 1.0])

    assert mean == pytest.approx(0.9)
    assert std == pytest.approx(0.1)


def test_std_divides_by_n_minus_one() -> None:
    # mean 2.5, squared distances 2.25 + 0.25 + 0.25 + 2.25 = 5, so std = sqrt(5 / 3)
    mean, std = mean_and_std([1.0, 2.0, 3.0, 4.0])

    assert mean == pytest.approx(2.5)
    assert std == pytest.approx(math.sqrt(5 / 3))


def test_one_value_has_no_std() -> None:
    mean, std = mean_and_std([0.7])

    assert mean == pytest.approx(0.7)
    assert std is None


def test_empty_values_raise() -> None:
    with pytest.raises(ValueError, match="empty"):
        mean_and_std([])
