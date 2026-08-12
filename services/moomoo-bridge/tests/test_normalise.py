import unittest

from app.normalise import normalise_snapshot


class NormaliseSnapshotTests(unittest.TestCase):
    def test_filters_codes_and_computes_change(self):
        rows = [
            {
                "code": "MY.1155",
                "name": "Malayan Banking Berhad",
                "last_price": 10.5,
                "prev_close_price": 10.0,
                "update_time": "2026-08-11 10:00:00",
            },
            {
                "code": "HK.00700",
                "name": "Not allowed",
                "last_price": 1,
                "prev_close_price": 1,
            },
        ]

        result = normalise_snapshot(rows, {"MY.1155"})

        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["code"], "MY.1155")
        self.assertEqual(result[0]["changePercent"], 5.0)

    def test_ignores_non_finite_prices(self):
        rows = [{"code": "US.MSFT", "last_price": float("nan"), "prev_close_price": 100}]
        self.assertEqual(normalise_snapshot(rows, {"US.MSFT"}), [])


if __name__ == "__main__":
    unittest.main()
