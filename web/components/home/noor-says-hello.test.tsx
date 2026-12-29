// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useImperativeHandle } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NoorSaysHello } from "./noor-says-hello";

// A fake avatar. It gets the status of the test, and needs no 3D.
const fake = vi.hoisted(() => ({ status: "playing", play: vi.fn(), restart: vi.fn() }));
vi.mock("../avatar/avatar-player", () => ({
    AvatarPlayer: function FakeAvatar(props: {
        label: string;
        clip: string;
        onStatus: (status: string) => void;
        ref: React.Ref<unknown>;
    }) {
        const { label, clip, onStatus, ref } = props;
        useImperativeHandle(ref, () => ({ play: fake.play, restart: fake.restart }));
        useEffect(() => onStatus(fake.status), []); // eslint-disable-line react-hooks/exhaustive-deps
        return <div role="img" aria-label={label} data-clip={clip} />;
    },
}));

beforeEach(() => {
    fake.status = "playing";
    vi.clearAllMocks();
});
afterEach(cleanup);

const hello = { clip: "/hello.glb", reviewed: false };
const picture = () => screen.getByRole("img", { name: "Noor signs “Hello”" });
const watch = () => fireEvent.click(screen.getByRole("button", { name: "Watch Noor" }));

it("shows a picture, and loads the avatar only when the learner asks for it", () => {
    render(<NoorSaysHello model="/noor.glb" hello={hello} />);
    expect(picture().tagName).toBe("IMG");
    watch();
    expect(picture().dataset.clip).toBe("/hello.glb");
    fireEvent.click(screen.getByRole("button", { name: "Watch again" }));
    expect(fake.restart).toHaveBeenCalledOnce();
});

it("plays at once with reduced motion, because the learner pressed the button", () => {
    fake.status = "ready";
    render(<NoorSaysHello model="/noor.glb" hello={hello} />);
    watch();
    expect(fake.play).toHaveBeenCalledOnce();
});

it("has no button when the avatar did not load, because the player has its own", () => {
    fake.status = "error";
    render(<NoorSaysHello model="/noor.glb" hello={hello} />);
    watch();
    expect(screen.queryByRole("button")).toBeNull();
});

it.each([
    ["avatar", null, hello],
    ["clip", "/noor.glb", null],
])("has only the picture when there is no %s", (_what, model, clip) => {
    render(<NoorSaysHello model={model} hello={clip} />);
    expect(picture().tagName).toBe("IMG");
    expect(screen.queryByRole("button")).toBeNull();
});
