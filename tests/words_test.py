"""Run with: python tests/words_test.py  (own server on a free port; the model is a stand-in, no key is used)"""
import http.client, json, os, sys, threading, unittest
from unittest import mock

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import trellis_server as studio

studio.GROQ_API_KEY = ""
studio.log.setLevel("CRITICAL")
server = studio.ThreadingHTTPServer(("127.0.0.1", 0), studio.StudioHandler)
threading.Thread(target=server.serve_forever, daemon=True).start()

ROOM = {"type": "bedroom", "width": 4.6, "length": 4.4, "front": "n", "finishes": ["paint", "brick"], "types": ["bed_double", "bed_round", "wall_tv"],
        "items": [{"id": "abcd1234", "type": "bed_double", "family": "bed", "size": [1.8, 2.1, 1.0], "selected": True, "name": "Ramesh", "brand": "x"}, {"id": "bad id!", "type": "bed_double", "family": "bed"}],
        "families": {"bed": ["bed_double", "bed_round"]}, "sizes": {"bed_double": ["king", "queen"]}, "designName": "Sharma ji ka ghar"}


def ask(prompt, answer, room=ROOM):
    """What the page gets when the model says this, and the call the model got."""
    with mock.patch.object(studio, "GROQ_API_KEY", "stand-in"), mock.patch.dict(sys.modules, {"groq": mock.MagicMock()}) as m:
        create = m["groq"].Groq.return_value.chat.completions.create
        create.return_value.choices[0].message.content = answer if isinstance(answer, str) else json.dumps(answer)
        c = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=10)
        c.request("POST", "/api/extract-prompt", json.dumps({"prompt": prompt, "room": room}), {"Host": "localhost", "Content-Type": "application/json"})
        return json.loads(c.getresponse().read())["data"], create


class Words(unittest.TestCase):
    def setUp(self):
        studio._calls.clear()
        studio._answers.clear()

    def test_good_answers_arrive(self):
        ops = [{"op": "item", "target": "bed", "id": "abcd1234", "patch": {"t": "bed_round", "o": "king", "c": "#ff0000", "c2": "#00ff00", "b": "Godrej", "turn": -90, "dims": [2, 2, 1]}},
               {"op": "add", "item": "wall_tv", "count": 2}, {"op": "remove", "target": "bed", "which": 2}, {"op": "wall", "side": "n", "c": "#0000ff", "f": "brick"}, {"op": "size", "width": 5, "length": 6}]
        data, _ = ask("make it cosy", {"ops": ops})
        self.assertTrue(data["groq_powered"])
        self.assertEqual(data["ops"], [
            {"op": "item", "target": "bed", "id": "abcd1234", "patch": {"t": "bed_round", "o": "king", "b": "Godrej", "c": 0xff0000, "c2": 0xff00, "dims": [2.0, 2.0, 1.0], "turn": -90}},
            {"op": "add", "item": "wall_tv", "count": 2, "patch": {}}, {"op": "remove", "target": "bed", "which": 2}, {"op": "wall", "side": "n", "c": 255, "f": "brick"}, {"op": "size", "width": 5.0, "length": 6.0}])

    def test_bad_answers_are_dropped(self):
        bad = [{"op": "item", "target": "rocket", "patch": {"turn": 90}}, {"op": "item", "target": "bed", "patch": {"c": "red", "turn": "x", "dims": [1, -2, 3], "o": "../x", "t": "door"}}, {"op": "item", "target": ["bed"], "id": {"a": 1}, "patch": {"turn": 5}},
               {"op": "add", "item": "__proto__"}, {"op": "remove"}, {"op": "wall", "f": "lava"}, {"op": "size", "width": True, "length": 1e999}, {"op": "shell", "cmd": "x"}, 5, None]
        self.assertEqual(ask("a", {"ops": bad})[0]["ops"], [])
        self.assertEqual(ask("b", {"ops": "text"})[0]["ops"], [])
        self.assertEqual(ask("c", "not json at all")[0]["groq_powered"], False)
        wild = ask("d", {"ops": [{"op": "item", "target": "bed", "which": True, "patch": {"turn": 99999, "b": "<script>LG</script>"}}] * 50})[0]["ops"]
        self.assertEqual(len(wild), 12)
        self.assertEqual(wild[0], {"op": "item", "target": "bed", "patch": {"b": "scriptLGscript", "turn": 360}})

    def test_a_mandap_is_not_the_stage_sofa(self):
        self.assertFalse(studio.heuristic_node_extractor("mandap ko phoolon wala karo")["scene_edits"]["stage_sofa"])

    def test_the_model_sees_the_room_but_no_personal_data(self):
        _, create = ask("bed theek karo", {"ops": []})
        sent = json.dumps(create.call_args[1]["messages"])
        self.assertIn("abcd1234", sent)
        self.assertIn("bed_round", sent)
        for private in ("Ramesh", "Sharma", "bad id"):
            self.assertNotIn(private, sent)

    def test_same_words_in_another_room_are_asked_again(self):
        self.assertEqual(ask("bed theek karo", {"ops": [{"op": "remove", "target": "bed"}]})[0]["ops"], [{"op": "remove", "target": "bed"}])
        other = {**ROOM, "items": [], "families": {}}
        data, create = ask("bed theek karo", {"ops": [{"op": "remove", "target": "bed"}]}, other)
        self.assertEqual(create.call_count, 1)
        self.assertEqual(data["ops"], [])

    def test_broken_room_data_is_harmless(self):
        for room in (None, 5, [], {}, {"types": 7}, {"types": ["a"], "items": "x", "families": [1], "sizes": {"a": 3}, "width": "1"}, {"types": ["a"], "items": [None, 4, {"id": 1}], "families": {"x": [None, {}]}}):
            studio._calls.clear()
            self.assertEqual(ask(f"x {room}", {"ops": [{"op": "wall", "side": "n", "c": "#112233"}]}, room)[1].call_count, 1)

    def test_without_a_key_no_model_is_asked(self):
        with mock.patch.object(studio, "ask_model") as model:
            self.assertEqual(studio.read_request("bed theek karo", None, studio.clean_room(ROOM))["ops"], [])
            model.assert_not_called()


if __name__ == "__main__":
    unittest.main()
