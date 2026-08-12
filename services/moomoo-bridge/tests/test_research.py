import unittest

from app.research import analyse_instrument, normalise_history


class ResearchTests(unittest.TestCase):
    def test_normalises_and_sorts_history(self):
        rows = [
            {"time_key": "2026-08-11 00:00:00", "close": 10.5, "volume": 1200},
            {"time_key": "2026-08-10 00:00:00", "close": 10.0, "volume": 1000},
            {"time_key": "", "close": 11.0, "volume": 1000},
        ]
        result = normalise_history(rows)
        self.assertEqual([point["date"] for point in result], ["2026-08-10", "2026-08-11"])

    def test_score_contract_is_deterministic_and_bounded(self):
        history = [
            {"date": f"2026-04-{(index % 28) + 1:02d}", "close": 100 + index * 0.4, "volume": 1000 + index * 10}
            for index in range(90)
        ]
        metadata = {
            "exchange": "NASDAQ",
            "sector": "Technology",
            "currency": "USD",
            "quality_baseline": 22,
            "catalyst_baseline": 15,
            "risks": ["Example risk"],
        }
        quote = {"code": "US.TEST", "name": "Test Company", "lastPrice": 136.0, "previousClose": 135.0, "changePercent": 0.74, "sourceTime": "2026-08-11"}
        result = analyse_instrument(quote=quote, history=history, metadata=metadata, market_state="AFTERNOON")
        self.assertGreaterEqual(result["score"], 0)
        self.assertLessEqual(result["score"], 100)
        self.assertEqual(sum(factor["score"] for factor in result["factors"]), result["score"])
        self.assertEqual(result["modelVersion"], "Market-data baseline v1.0")
        self.assertEqual(result["dataCompleteness"], "partial")


if __name__ == "__main__":
    unittest.main()
