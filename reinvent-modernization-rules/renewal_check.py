"""Tomorrow Unpacked teaching example. All years, rules and fees are invented.

Run with Python 3: python3 renewal_check.py
The three test expectations are written out separately from the calculators.
"""

# These are the tests for the new requirement: more than ten completed years.
# Each pair contains the member's completed years and the expected fee in dollars.
ACCEPTANCE_CASES = ((9, 55), (10, 55), (11, 40))


def original_fee(years):
    """The original club program gives the discount at ten completed years."""
    return 40 if years >= 10 else 55


def rewritten_fee(years):
    """The rewritten requirement gives the discount after ten completed years."""
    return 40 if years > 10 else 55


def main():
    print("Years | Expected by rewrite tests | Rewrite | Original | Test | Same bill?")
    for years, expected in ACCEPTANCE_CASES:
        new = rewritten_fee(years)
        old = original_fee(years)
        verdict = "pass" if new == expected else "fail"
        same_bill = "yes" if new == old else "no"
        print(f"{years:>5} | {expected:>25} | {new:>7} | {old:>8} | {verdict:>4} | {same_bill}")


if __name__ == "__main__":
    main()
