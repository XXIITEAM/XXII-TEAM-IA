"""Local fictional LUM escrow. No external API or real-money operation."""
from contextlib import contextmanager
import re
import sqlite3

SCHEMA = """
CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY, balance INTEGER NOT NULL CHECK(balance >= 0),
    role TEXT NOT NULL CHECK(role IN ('sponsor','resident')));
CREATE TABLE IF NOT EXISTS lots (
    id TEXT PRIMARY KEY, state TEXT NOT NULL CHECK(state IN ('open','reserved','built')),
    owner TEXT REFERENCES accounts(id));
CREATE TABLE IF NOT EXISTS commissions (
    id TEXT PRIMARY KEY, sponsor TEXT NOT NULL REFERENCES accounts(id),
    worker TEXT REFERENCES accounts(id), amount INTEGER NOT NULL CHECK(amount > 0),
    lot TEXT REFERENCES lots(id), delivery TEXT,
    state TEXT NOT NULL CHECK(state IN ('open','claimed','submitted','settled','cancelled')));
CREATE TABLE IF NOT EXISTS transactions (
    commission TEXT NOT NULL REFERENCES commissions(id),
    kind TEXT NOT NULL CHECK(kind IN ('hold','pay','refund')),
    account TEXT NOT NULL REFERENCES accounts(id), amount INTEGER NOT NULL CHECK(amount > 0),
    PRIMARY KEY (commission,kind));
CREATE TABLE IF NOT EXISTS reviews (
    commission TEXT PRIMARY KEY REFERENCES commissions(id),
    score INTEGER NOT NULL CHECK(score BETWEEN 1 AND 5));
"""
KEY = re.compile(r"[a-z0-9][a-z0-9_-]{0,62}\Z")
LIMIT = 1_000_000_000

def key(value):
    if not isinstance(value, str) or not KEY.fullmatch(value):
        raise ValueError("Identifiant de simulation invalide.")
    return value

class TownEconomy:
    def __init__(self, path=":memory:"):
        self.db = sqlite3.connect(path, isolation_level=None, timeout=5.0)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript(SCHEMA)

    @contextmanager
    def atomic(self):
        self.db.execute("BEGIN IMMEDIATE")
        try:
            yield
        except BaseException:
            self.db.rollback()
            raise
        else:
            self.db.commit()

    def initialize(self, balances, lots):
        """Fixture/export import only. Never callable as an inhabitant action."""
        with self.atomic():
            if self.db.execute("SELECT count(*) FROM accounts").fetchone()[0]:
                raise ValueError("Une économie initialisée ne peut pas être refinancée ici.")
            for account, role, balance in balances:
                if type(balance) is not int or not 0 <= balance <= LIMIT:
                    raise ValueError("Solde fictif de départ invalide.")
                self.db.execute("INSERT INTO accounts VALUES (?,?,?)",(key(account),balance,role))
            for lot in lots:
                self.db.execute("INSERT INTO lots VALUES (?,'open',NULL)",(key(lot),))

    def account(self, uid):
        a = self.db.execute("SELECT * FROM accounts WHERE id=?",(key(uid),)).fetchone()
        if a is None:
            raise ValueError("Compte de simulation inconnu.")
        return a

    def contract(self, cid):
        v = self.db.execute("SELECT * FROM commissions WHERE id=?",(key(cid),)).fetchone()
        if v is None:
            raise ValueError("Projet fictif inconnu.")
        return v

    def commission(self, sponsor, cid, amount, lot=None):
        """A real adapter must supply sponsor from its verified session, never user text."""
        key(cid)
        if type(amount) is not int or not 0 < amount <= LIMIT:
            raise ValueError("Somme fictive invalide.")
        with self.atomic():
            if self.account(sponsor)["balance"] < amount:
                raise ValueError("Fonds LUM insuffisants.")
            if lot is not None:
                key(lot)
                if self.db.execute("UPDATE lots SET state='reserved',owner=? WHERE id=? AND state='open'",
                                   (sponsor,lot)).rowcount != 1:
                    raise ValueError("Terrain indisponible.")
            self.db.execute("INSERT INTO commissions VALUES (?,?,NULL,?,?,NULL,'open')",
                            (cid,sponsor,amount,lot))
            self.db.execute("UPDATE accounts SET balance=balance-? WHERE id=?",(amount,sponsor))
            self.db.execute("INSERT INTO transactions VALUES (?,'hold',?,?)",(cid,sponsor,amount))

    def claim(self, worker, cid):
        with self.atomic():
            job=self.contract(cid)
            if job["state"]!="open" or job["sponsor"]==worker or self.account(worker)["role"]!="resident":
                raise ValueError("Ce contrat n’est pas à prendre par cet habitant.")
            self.db.execute("UPDATE commissions SET worker=?,state='claimed' WHERE id=?",(worker,cid))

    def submit(self, worker, cid, delivery):
        # A local, opaque reference only: no URL, secrets, or real client information.
        key(delivery)
        with self.atomic():
            job=self.contract(cid)
            if job["worker"]!=worker or job["state"]!="claimed":
                raise ValueError("Livraison hors contrat.")
            self.db.execute("UPDATE commissions SET delivery=?,state='submitted' WHERE id=?",(delivery,cid))

    def approve(self, sponsor, cid):
        with self.atomic():
            job=self.contract(cid)
            if job["sponsor"]!=sponsor:
                raise ValueError("Seul le commanditaire valide.")
            if job["state"]=="settled":
                return False
            if job["state"]!="submitted":
                raise ValueError("Aucun livrable à valider.")
            payee=job["worker"]
            amount=job["amount"]
            self.db.execute("UPDATE accounts SET balance=balance+? WHERE id=?",(amount,payee))
            self.db.execute("INSERT INTO transactions VALUES (?,'pay',?,?)",(cid,payee,amount))
            if job["lot"] is not None:
                if self.db.execute("UPDATE lots SET state='built' WHERE id=? AND owner=? AND state='reserved'",
                                   (job["lot"],sponsor)).rowcount!=1:
                    raise ValueError("Réservation du terrain incohérente.")
            self.db.execute("UPDATE commissions SET state='settled' WHERE id=?",(cid,))
            return True

    def cancel_unclaimed(self, sponsor, cid):
        with self.atomic():
            job=self.contract(cid)
            if job["sponsor"]!=sponsor or job["state"]!="open":
                raise ValueError("Seul un contrat non pris peut être annulé par le commanditaire.")
            self.db.execute("UPDATE accounts SET balance=balance+? WHERE id=?",(job["amount"],sponsor))
            self.db.execute("INSERT INTO transactions VALUES (?,'refund',?,?)",(cid,sponsor,job["amount"]))
            if job["lot"] is not None:
                self.db.execute("UPDATE lots SET state='open',owner=NULL WHERE id=? AND state='reserved'",(job["lot"],))
            self.db.execute("UPDATE commissions SET state='cancelled' WHERE id=?",(cid,))

    def review(self, sponsor, cid, score):
        """One optional rating of the settled deliverable, never of the resident."""
        if type(score) is not int or not 1 <= score <= 5:
            raise ValueError("Note fictive de 1 à 5 attendue.")
        with self.atomic():
            job=self.contract(cid)
            if job["sponsor"]!=sponsor or job["state"]!="settled":
                raise ValueError("Seul le commanditaire note ce livrable après validation.")
            self.db.execute("INSERT INTO reviews VALUES (?,?)",(cid,score))

    def circulating_and_reserved(self):
        balance=self.db.execute("SELECT coalesce(sum(balance),0) FROM accounts").fetchone()[0]
        reserved=self.db.execute("SELECT coalesce(sum(amount),0) FROM commissions WHERE state IN ('open','claimed','submitted')").fetchone()[0]
        return balance+reserved

    def scenery_snapshot(self):
        """Read-only 3D projection; retain no payer/worker, grant, or work data."""
        return [dict(row) for row in self.db.execute("SELECT id,state FROM lots ORDER BY id")]
