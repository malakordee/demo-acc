"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { asset } from "@/lib/base-path";

// Sign-in card, as in อุทกเหนือ (demo-rio-northern): it floats under the sign-in button, grows out of it
// on open and shrinks back into it on close (Web Animations, so a close mid-open reverses from where the
// card is). The demo has no accounts: the fields are filled and read-only, and signing in opens the map.

const OPEN = "cubic-bezier(0.2, 0.95, 0.25, 1)";
const CLOSE = "cubic-bezier(0.55, 0, 0.8, 0.2)";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** transform that lays the card exactly over the button */
function overButton(card: HTMLElement, btn: HTMLElement) {
  const a = btn.getBoundingClientRect();
  const b = card.getBoundingClientRect();
  const dx = a.left + a.width / 2 - (b.left + b.width / 2);
  const dy = a.top + a.height / 2 - (b.top + b.height / 2);
  return `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(a.width / b.width).toFixed(3)}, ${(a.height / b.height).toFixed(3)})`;
}

const Icon = ({ d }: { d: string[] }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d.map((p) => (
      <path key={p} d={p} />
    ))}
  </svg>
);
const LOG_IN = ["M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4", "m10 17 5-5-5-5", "M15 12H3"];
const USER = ["M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2", "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"];
const BUILDING = ["M3 21h18", "M5 21V7l7-4 7 4v14", "M9 21v-6h6v6", "M9 10h.01M15 10h.01"];
const X = ["M18 6 6 18", "m6 6 12 12"];

export function LoginPop() {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLFormElement>(null);
  const closing = useRef(false);
  const anim = useRef<Animation | null>(null);
  const router = useRouter();

  const place = useCallback(() => {
    const c = card.current, b = btn.current;
    if (!c || !b) return;
    const r = b.getBoundingClientRect();
    const top = Math.round(r.bottom + 14);
    c.style.top = `${top}px`;
    // never cover the seismic trace along the bottom of the welcome screen
    const trace = document.querySelector(".trace")?.getBoundingClientRect();
    const room = trace ? Math.round(trace.top - 12 - top) : innerHeight - top - 12;
    c.style.maxHeight = trace ? `${Math.max(320, room)}px` : "";
    // the larger card only where all of it fits above the trace (user, 16 Dec 2026)
    c.classList.toggle("is-roomy", innerWidth > 760 && room >= 600);
    // desktop: sit inward of the button, over the photo's sky, not flush with the screen edge
    const inset = innerWidth > 760 ? Math.round(Math.min(110, innerWidth * 0.055)) : 0;
    // phone: the card spans the screen with an even 12px margin
    c.style.right = innerWidth > 760 ? `${Math.max(12, Math.round(innerWidth - r.right) + inset)}px` : "12px";
  }, []);

  // grow out of the button
  useLayoutEffect(() => {
    const c = card.current, b = btn.current;
    if (!open || !c || !b) return;
    closing.current = false;
    place();
    if (!calm()) {
      anim.current = c.animate(
        [
          { transform: overButton(c, b), opacity: 0.35, borderRadius: "40px" },
          { transform: "none", opacity: 1, borderRadius: "20px" },
        ],
        { duration: 460, easing: OPEN },
      );
      c.querySelectorAll(".login__head, .login__body, .login__close").forEach((el) =>
        el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: 460, easing: "ease-out" }),
      );
    }
    const t = setTimeout(() => c.querySelector<HTMLElement>(".login__go")?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(t);
  }, [open, place]);

  const close = useCallback(() => {
    const c = card.current, b = btn.current;
    if (!c || closing.current) return;
    closing.current = true;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setOpen(false);
      b?.focus({ preventScroll: true });
    };
    c.parentElement?.classList.add("is-closing");
    if (!b || calm()) return void setTimeout(finish, 160);
    anim.current?.cancel();
    c.querySelectorAll(".login__head, .login__body, .login__close").forEach((el) =>
      el.animate([{ opacity: 1 }, { opacity: 0, offset: 0.45 }, { opacity: 0 }], { duration: 300, fill: "forwards" }),
    );
    c.animate(
      [
        { transform: "none", opacity: 1, borderRadius: "20px" },
        { transform: overButton(c, b), opacity: 0.2, borderRadius: "40px" },
      ],
      { duration: 300, easing: CLOSE, fill: "forwards" },
    ).onfinish = finish;
    setTimeout(finish, 420); // backstop if the finish event never arrives (background tab)
  }, []);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      // keep Tab inside the card
      if (e.key === "Tab" && card.current) {
        const f = [...card.current.querySelectorAll<HTMLElement>("button, input")];
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
        else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
      }
    };
    addEventListener("keydown", key);
    addEventListener("resize", place);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("resize", place);
    };
  }, [open, close, place]);

  return (
    <>
      <button
        ref={btn}
        type="button"
        className="welcome__login"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Icon d={LOG_IN} />
        ลงชื่อเข้าใช้
      </button>

      {open && (
        <div
          className="login-pop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <form
            ref={card}
            className="login"
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-title"
            onSubmit={(e) => {
              e.preventDefault();
              router.push("/map");
            }}
          >
            <button type="button" className="login__close" aria-label="ปิด" onClick={close}>
              <Icon d={X} />
            </button>
            <div className="login__head">
              <Image src={asset("/rid-logo.png")} alt="กรมชลประทาน" width={129} height={136} />
              <h2 id="login-title">เข้าสู่ระบบเจ้าหน้าที่</h2>
              <p>ส่วนความปลอดภัยเขื่อน · กรมชลประทาน</p>
            </div>
            <div className="login__body">
              <label className="login__field">
                <span>ชื่อผู้ใช้</span>
                <span className="login__input">
                  <Icon d={USER} />
                  <input value="officer.damsafety" readOnly />
                </span>
              </label>
              <label className="login__field">
                <span>หน่วยงาน</span>
                <span className="login__input">
                  <Icon d={BUILDING} />
                  <input value="ส่วนความปลอดภัยเขื่อน" readOnly />
                </span>
              </label>
              <button type="submit" className="login__go">
                <Icon d={LOG_IN} />
                เข้าสู่ระบบ
              </button>
              <p className="login__note">ระบบจำลอง ไม่ต้องใส่รหัสผ่าน</p>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
