import copy
import tempfile
import unittest
from pathlib import Path

import yaml
from PIL import Image

from pet_support import PET, make_font, make_pet, make_sheet
from support import ROOT
from config.core import ConfigError
from config.pets import render_assets


class PetValidationTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name)
        make_font(self.base)

    def pet(self, mutate=None, **kwargs):
        data = copy.deepcopy(PET)
        if mutate:
            mutate(data)
        return make_pet(self.base, pet=data, **kwargs)

    def fails(self, *fragments):
        with self.assertRaises(ConfigError) as caught:
            render_assets(self.base)
        for fragment in fragments:
            self.assertIn(fragment, str(caught.exception))
        return str(caught.exception)

    def test_valid_pet_renders(self):
        self.pet()
        text = render_assets(self.base)
        self.assertIn("PET_COUNT = 1", text)

    def test_pets_sorted_by_id(self):
        make_pet(self.base, "zed")
        make_pet(self.base, "abe")
        text = render_assets(self.base)
        self.assertLess(text.index('"abe"'), text.index('"zed"'))
        self.assertIn("PET_COUNT = 2", text)

    def test_no_pets(self):
        self.fails("pets: no pets found")

    def test_folder_without_pet_yaml(self):
        (self.base / "pets" / "empty").mkdir(parents=True)
        self.fails("pets/empty", "no pet.yaml")

    def test_folder_name_must_be_identifier(self):
        make_pet(self.base, "Bad-Id")
        self.fails("pets/Bad-Id", "lowercase identifier")

    def test_error_names_file_and_key_path(self):
        self.pet(lambda d: d["animations"]["idle"].update(frames=[0, 99]))
        self.assertEqual(self.fails(), "pets/tiny/pet.yaml: animations.idle.frames[1]: "
                                       "frame 99 is outside the sheet (4 frames)")

    def test_unknown_keys_at_every_level(self):
        cases = [(lambda d: d.update(mood=1), "mood: unknown field"),
                 (lambda d: d["sprite"].update(tint=1), "sprite.tint: unknown field"),
                 (lambda d: d["animations"]["idle"].update(speed=1), "animations.idle.speed: unknown field")]
        for mutate, message in cases:
            with self.subTest(message):
                self.pet(mutate)
                self.fails("pets/tiny/pet.yaml", message)

    def test_missing_files(self):
        self.pet(sheet=False)
        self.fails("pets/tiny/pet.yaml", "sprite.sheet", "sprites.png not found")
        self.pet()
        (self.base / "pets/tiny/background.png").unlink()
        self.fails("pets/tiny/pet.yaml: background:", "background.png not found")

    def test_unreadable_png(self):
        self.pet()
        (self.base / "pets/tiny/sprites.png").write_bytes(b"not a png")
        self.fails("sprite.sheet", "not a readable PNG")

    def test_path_escape_rejected(self):
        self.pet(lambda d: d.update(background="../x.png"))
        self.fails("background", "without '..'")

    def test_name_rules(self):
        for bad in ("", "x" * 17, "café", 5):
            with self.subTest(bad):
                self.pet(lambda d: d.update(name=bad))
                self.fails("pets/tiny/pet.yaml: name:", "1 to 16 printable ASCII")

    def test_frame_size_must_divide_sheet(self):
        self.pet(lambda d: d["sprite"].update(frame=[3, 2]))
        self.fails("sprite.frame", "not a multiple of 3x2")

    def test_frame_size_positive(self):
        self.pet(lambda d: d["sprite"].update(frame=[0, 2]))
        self.fails("sprite.frame[0]")

    def test_frame_index_out_of_range(self):
        self.pet(lambda d: d["animations"]["wave"].update(frames=[4]))
        self.fails("animations.wave.frames[0]", "frame 4 is outside the sheet (4 frames)")

    def test_negative_frame_index(self):
        self.pet(lambda d: d["animations"]["wave"].update(frames=[-1]))
        self.fails("animations.wave.frames[0]")

    def test_transparent_frame_rejected(self):
        self.pet(lambda d: d["animations"]["wave"].update(frames=[1, 2]))
        self.fails("animations.wave.frames[1]", "frame 2 is entirely transparent")

    def test_fps_range(self):
        for bad in (0, 31, "fast"):
            with self.subTest(bad):
                self.pet(lambda d: d["animations"]["idle"].update(fps=bad))
                self.fails("animations.idle.fps")

    def test_frame_count_range(self):
        self.pet(lambda d: d["animations"]["idle"].update(frames=[]))
        self.fails("animations.idle.frames", "1 to 255")
        self.pet(lambda d: d["animations"]["idle"].update(frames=[0] * 256))
        self.fails("animations.idle.frames", "1 to 255")
        self.pet(lambda d: d["animations"]["idle"].update(frames=[0] * 255))
        render_assets(self.base)

    def test_scale_range(self):
        for bad in (0, 8):
            with self.subTest(bad):
                self.pet(lambda d: d["sprite"].update(scale=bad))
                self.fails("sprite.scale")

    def test_scaled_frame_must_fit_canvas(self):
        folder = self.pet(lambda d: d["sprite"].update(frame=[40, 40], scale=6))
        make_sheet(folder / "sprites.png", 1, 1, 40)
        self.fails("sprite.scale", "240x240", "234x234")

    def test_idle_required(self):
        self.pet(lambda d: d["animations"].pop("idle"))
        self.fails("animations", "missing required animation idle")

    def test_animation_names_are_identifiers(self):
        self.pet(lambda d: d["animations"].update({"Bad Name": {"frames": [0], "fps": 1}}))
        self.fails("animations.Bad Name", "lowercase identifiers")

    def test_loop_must_be_boolean(self):
        self.pet(lambda d: d["animations"]["idle"].update(loop="yes"))
        self.fails("animations.idle.loop")

    def test_too_many_sprite_colours(self):
        folder = self.pet()
        img = Image.new("RGBA", (16, 16))
        for i in range(256):  # 256 distinct RGB565 colours, all opaque in frame 0..3
            img.putpixel((i % 16, i // 16), (i & 0xF8, (i * 7) & 0xFC, 0, 255))
        img.save(folder / "sprites.png")
        data = copy.deepcopy(PET)
        data["sprite"]["frame"] = [16, 16]
        data["animations"] = {"idle": {"frames": [0], "fps": 1}}
        (folder / "pet.yaml").write_text(yaml.safe_dump(data), encoding="utf-8")
        self.fails("sprite.sheet", "more than 255 colours plus transparency")

    def test_too_many_background_colours(self):
        folder = self.pet()
        img = Image.new("RGB", (234, 234))
        for i in range(257):
            img.putpixel((i % 234, i // 234), (i // 32 * 8, (i % 32) * 8, 0))
        img.save(folder / "background.png")
        self.fails("pets/tiny/pet.yaml: background:", "more than 256 colours")

    def test_background_size(self):
        folder = self.pet()
        Image.new("RGB", (100, 234)).save(folder / "background.png")
        self.fails("background", "100x234", "exactly 234x234")

    def test_malformed_yaml_names_file(self):
        folder = self.pet()
        (folder / "pet.yaml").write_text("name: [oops\n", encoding="utf-8")
        self.fails("pets/tiny/pet.yaml", "malformed YAML")

    def test_empty_pet_yaml(self):
        folder = self.pet()
        (folder / "pet.yaml").write_text("", encoding="utf-8")
        self.fails("pets/tiny/pet.yaml", "must be a mapping")

    def test_real_repo_renders(self):
        text = render_assets(ROOT)
        self.assertIn('"sprout"', text)
        self.assertIn("sprout_states[]", text)

    def states(self, **block):
        self.pet(lambda d: d.update(states=block))

    def test_states_absent_emits_all_undefined(self):
        self.pet()
        text = render_assets(self.base)
        self.assertEqual(text.count("{PET_ANIM_NONE, PetMotion::None},"), 7)
        self.assertIn("tiny_animations, 2, 0, tiny_states}", text)

    def test_states_emit_indexes_and_motions(self):
        self.states(idle={"animation": "idle"}, tea_ready={"animation": "wave", "motion": "hop"})
        text = render_assets(self.base)
        self.assertIn("{0, PetMotion::None},  // idle", text)
        self.assertIn("{PET_ANIM_NONE, PetMotion::None},  // brewing", text)
        self.assertIn("{1, PetMotion::Hop},  // tea_ready", text)

    def test_header_has_state_asserts(self):
        self.pet()
        text = render_assets(self.base)
        self.assertIn('static_assert(uint8_t(PetState::AlmostReady) == 2, "pet state order");', text)
        self.assertIn('static_assert(PET_STATE_COUNT == 7, "pet state count");', text)
        self.assertIn('static_assert(uint8_t(PetMotion::Pace) == 2, "pet motion order");', text)
        self.assertIn('static_assert(uint8_t(PetMotion::Count) == 3, "pet motion count");', text)

    def test_states_must_be_mapping(self):
        self.pet(lambda d: d.update(states=["idle"]))
        self.assertEqual(self.fails("pets/tiny/pet.yaml: states:", "must be a mapping").count("states.idle"), 0)

    def test_unknown_state_name(self):
        self.states(dancing={"animation": "idle"})
        self.fails("states.dancing:", "unknown state", "almost_ready")

    def test_unknown_key_in_state(self):
        self.states(idle={"animation": "idle", "speed": 2})
        self.fails("states.idle.speed: unknown field")

    def test_state_missing_animation(self):
        self.states(idle={"motion": "hop"})
        self.fails("states.idle:", "missing fields ['animation']")

    def test_state_must_be_mapping(self):
        self.states(idle="idle")
        self.fails("states.idle: must be a mapping")

    def test_unknown_animation(self):
        self.states(idle={"animation": "dance"})
        self.fails("states.idle.animation:", "unknown animation 'dance'")

    def test_bad_motion(self):
        self.states(idle={"animation": "idle", "motion": "fly"})
        self.fails("states.idle.motion:", "none, hop, pace")


class MissingPillowTest(unittest.TestCase):
    def test_clear_message(self):
        import sys
        from unittest import mock
        with mock.patch.dict(sys.modules, {"PIL": None}):
            with self.assertRaises(ConfigError) as caught:
                render_assets(ROOT)
        self.assertIn("pip install -r requirements.txt", str(caught.exception))
        self.assertNotIn("Invalid", str(caught.exception))
