from tempfile import TemporaryDirectory
import unittest
from town_economy import TownEconomy

class EconomyTest(unittest.TestCase):
    def setUp(self):
        self.e=TownEconomy()
        self.e.initialize([("human","sponsor",100),("tailor","resident",0),("builder","resident",0)],["lot-01"])
    def tearDown(self):
        self.e.db.close()

    def test_virtual_store_to_house(self):
        self.e.commission("human","store-fixture",70)
        self.assertEqual(self.e.account("human")["balance"],30)
        with self.assertRaises(ValueError): self.e.approve("human","store-fixture")
        self.e.claim("tailor","store-fixture")
        self.e.submit("tailor","store-fixture","local-fixture-01")
        with self.assertRaises(ValueError): self.e.approve("tailor","store-fixture")
        self.assertTrue(self.e.approve("human","store-fixture"))
        self.assertFalse(self.e.approve("human","store-fixture"))
        self.e.commission("tailor","build-fixture",50,"lot-01")
        self.assertEqual(self.e.scenery_snapshot(),[{"id":"lot-01","state":"reserved"}])
        self.e.claim("builder","build-fixture")
        self.e.submit("builder","build-fixture","local-house-fixture-01")
        self.e.approve("tailor","build-fixture")
        self.assertEqual(self.e.scenery_snapshot(),[{"id":"lot-01","state":"built"}])
        self.assertEqual([self.e.account(a)["balance"] for a in ("human","tailor","builder")],[30,20,50])
        self.assertEqual(self.e.circulating_and_reserved(),100)

    def test_no_overdraft_or_double_lot(self):
        with self.assertRaises(ValueError): self.e.commission("tailor","unfunded",30,"lot-01")
        self.e.commission("human","first",10,"lot-01")
        with self.assertRaises(ValueError): self.e.commission("human","second",10,"lot-01")
        self.assertEqual(self.e.account("human")["balance"],90)
        self.e.cancel_unclaimed("human","first")
        self.assertEqual(self.e.account("human")["balance"],100)
        self.assertEqual(self.e.scenery_snapshot(),[{"id":"lot-01","state":"open"}])

    def test_optional_review_of_deliverable(self):
        self.e.commission("human","site-1",15)
        self.e.claim("tailor","site-1")
        self.e.submit("tailor","site-1","fixture-1")
        with self.assertRaises(ValueError): self.e.review("human","site-1",4)
        self.e.approve("human","site-1")
        with self.assertRaises(ValueError): self.e.review("tailor","site-1",4)
        self.e.review("human","site-1",4)
        self.assertEqual(self.e.account("tailor")["balance"],15)

    def test_persistent_and_claim_once(self):
        with TemporaryDirectory() as d:
            filename=d+"/game.sqlite"
            a=TownEconomy(filename)
            a.initialize([("human","sponsor",20),("tailor","resident",0),("builder","resident",0)],[])
            a.commission("human","commission-1",3)
            b=TownEconomy(filename)
            a.claim("tailor","commission-1")
            with self.assertRaises(ValueError): b.claim("builder","commission-1")
            self.assertEqual(b.contract("commission-1")["worker"],"tailor")
            a.db.close(); b.db.close()

if __name__=="__main__":
    unittest.main()
