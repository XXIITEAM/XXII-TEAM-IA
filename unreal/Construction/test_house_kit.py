from house_kit import CELL_CM,KINDS,STYLES,starter,validate
from copy import deepcopy
import unittest

class KitTest(unittest.TestCase):
    def test_all_starters_from_one_kit(self):
        for name in STYLES:
            plan=starter(name)
            with self.subTest(name=name):
                result=validate(plan,(1200,1100))
                self.assertEqual(result["entrances"],1)
                self.assertLessEqual(result["counts"].keys(),KINDS.keys())
                self.assertGreater(result["counts"]["window-wall"],0)

    def test_custom_build_and_parcel_size(self):
        p=starter("longere")
        p["style"]="custom"
        for r in p["parts"]: r["cell"][0]+=4
        validate(p,(2500,1400))  # Addition uses no bespoke starter style or script.
        with self.assertRaises(ValueError): validate(p,(1200,1100))

    def test_cannot_seal_or_double_a_wall(self):
        p=starter("jardin")
        for r in p["parts"]:
            if r["kind"]=="door-wall": r["kind"]="solid-wall"
        with self.assertRaises(ValueError): validate(p,(1200,1100))
        p=starter("jardin")
        wall=next(r for r in p["parts"] if r["kind"]=="door-wall")
        p["parts"].append(deepcopy(wall))
        with self.assertRaises(ValueError): validate(p,(1200,1100))

    def test_porches_and_door_sizes(self):
        for kind in ("small-door-wall","wide-door-wall"):
            p=starter("jardin")
            door=next(r for r in p["parts"] if r["kind"]=="door-wall")
            door["kind"]=kind
            p["parts"].append(dict(door,kind="entry-porch"))
            validate(p,(1200,1100))
            p["parts"][-1]["cell"]=[0,0,0]
            with self.assertRaises(ValueError): validate(p,(1200,1100))

    def test_no_floating_storey(self):
        p=starter("bourg")
        p["parts"].append(dict(kind="floor",cell=[0,0,3],turn="S"))
        with self.assertRaises(ValueError): validate(p,(1200,1100))
