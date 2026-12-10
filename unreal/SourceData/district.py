"""Portable district registry. No schedules, waypoints, trajectories, or opinions."""
import argparse
import json
import math
import re
from collections import defaultdict
from pathlib import Path

IDENT = re.compile(r"[a-z0-9][a-z0-9-]{0,62}\Z")
TAG = re.compile(r"[A-Za-z0-9_]{1,96}\Z")
ACCESS = {"public", "resident", "resident-or-invited"}

def check(condition, message):
    if not condition:
        raise ValueError(message)

def fields(record, required, optional=()):
    check(isinstance(record, dict), "Object expected")
    check(set(required) <= record.keys() <= set(required) | set(optional),
          "Unexpected or missing fields on " + str(record.get("id", "district")))

def point(values):
    check(isinstance(values, list) and len(values)==3
          and all(type(v) in (int,float) and math.isfinite(v) for v in values),
          "Position must be 3 finite coordinates")

def rows(data, name):
    records=data[name]
    check(isinstance(records,list), name+" must be a list")
    result={}
    for v in records:
        check(isinstance(v,dict) and isinstance(v.get("id"),str) and IDENT.fullmatch(v["id"]),
              "Invalid "+name+" ID")
        check(v["id"] not in result, "Duplicate "+name+" ID: "+v["id"])
        result[v["id"]]=v
    return result

def tag(v):
    check(isinstance(v,str) and TAG.fullmatch(v), "Invalid actor tag")

class District:
    def __init__(self,data):
        fields(data,("version","districtId","unit","navigation","residents","homes","entrances","places"))
        check(type(data["version"]) is int and data["version"]==1, "Unsupported district version")
        check(isinstance(data["districtId"],str) and IDENT.fullmatch(data["districtId"]), "Invalid district ID")
        check(data["unit"]=="centimeter" and data["navigation"]=="geometry",
              "Use free geometry-based navigation in centimeters")
        self.residents, self.homes,self.entrances,self.places = (
            rows(data,k) for k in ("residents","homes","entrances","places"))
        self.entrances_by_home=defaultdict(list)
        self.places_by_kind=defaultdict(list)
        actor_tags=set()
        for v in self.homes.values():
            fields(v,("id","actorTag","label"))
            tag(v["actorTag"])
            check(v["actorTag"] not in actor_tags,"Duplicate home actor tag")
            actor_tags.add(v["actorTag"])
        for v in self.residents.values():
            fields(v,("id","displayName","actorTag"),("homeId",))
            tag(v["actorTag"])
            check(v["actorTag"] not in actor_tags,"Duplicate resident actor tag")
            actor_tags.add(v["actorTag"])
            check(v.get("homeId") is None or v["homeId"] in self.homes, "Unknown resident home")
        unique_doors=set()
        for v in self.entrances.values():
            fields(v,("id","homeId","doorTag","position"))
            check(v["homeId"] in self.homes, "Unknown entrance home")
            tag(v["doorTag"]);point(v["position"])
            door=(v["homeId"],v["doorTag"])
            check(door not in unique_doors,"Duplicate door within home")
            unique_doors.add(door)
            self.entrances_by_home[v["homeId"]].append(v["id"])
        check(all(h in self.entrances_by_home for h in self.homes),"Home without entrance")
        for v in self.places.values():
            fields(v,("id","kind","scope","access"),("homeId","position"))
            check(isinstance(v["kind"],str) and IDENT.fullmatch(v["kind"]), "Invalid place kind")
            check(v["access"] in ACCESS and v["scope"] in {"inside","outside"}, "Invalid place access or scope")
            home=v.get("homeId")
            check(home is None or home in self.homes,"Unknown place home")
            check(v["access"]=="public" or home is not None, "Private place without assigned home")
            check(v["scope"]=="outside" or home is not None, "Interior place lacks home")
            if "position" in v:
                point(v["position"])
            self.places_by_kind[v["kind"]].append(v["id"])

    def allowed(self,resident_id,place_id,invited_home_ids=()):
        """Invitations are verified by the caller; this function never creates them."""
        person=self.residents[resident_id]
        place=self.places[place_id]
        home=place.get("homeId")
        if place["access"]=="public" or person.get("homeId")==home:
            return True
        return place["access"]=="resident-or-invited" and home in invited_home_ids

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("district",type=Path)
    p=parser.parse_args().district
    try:
        district=District(json.loads(p.read_text(encoding="utf-8")))
    except (OSError,ValueError,TypeError) as error:
        parser.exit(2, f"{p.name}: {error}\n")
    print(f"{p.name}: {len(district.residents)} habitants, {len(district.homes)} logements, "
          f"{len(district.entrances)} portes, {len(district.places)} lieux; aucun itinéraire défini.")

if __name__=="__main__":
    main()
