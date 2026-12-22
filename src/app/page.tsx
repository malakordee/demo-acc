import Image from "next/image";
import Link from "next/link";
import { LoginPop } from "./login-pop";
import { SeismicTrace } from "./seismic-trace";
import { DEMO_SUMMARY } from "@/lib/demo-data";
import { asset } from "@/lib/base-path";

const rise = (i: number) => ({ "--i": i }) as React.CSSProperties;

export default function Welcome() {
  const s = DEMO_SUMMARY;
  return (
    <main className="welcome">
      <Image
        className="welcome__photo"
        src={asset("/img/bhumibol-dam.jpg")}
        alt=""
        fill
        priority
        sizes="100vw"
      />
      <div className="welcome__shade" />
      <SeismicTrace />

      <LoginPop />

      <div className="welcome__card">
        <div className="welcome__lockup rise" style={rise(0)}>
          <Image src={asset("/rid-logo.png")} alt="กรมชลประทาน" width={129} height={136} priority />
          <span className="welcome__rule" aria-hidden="true" />
          <h1>
            ระบบฐานข้อมูลและ
            <br />
            การเตือนภัยแผ่นดินไหว
            <span>สำหรับงานด้านความปลอดภัยเขื่อน</span>
          </h1>
        </div>


        <dl className="welcome__facts rise" style={rise(1)}>
          <div>
            <dt>เครื่องวัด</dt>
            <dd>{s.instruments}</dd>
          </div>
          <div>
            <dt>เขื่อน</dt>
            <dd>{s.dams}</dd>
          </div>
          <div>
            <dt>อ่างเก็บน้ำ</dt>
            <dd>{s.reservoirs}</dd>
          </div>
          <div className="event">
            <dt>แผ่นดินไหวล่าสุด · {s.latest.place}</dt>
            <dd>M{s.latest.magnitude.toFixed(1)}</dd>
          </div>
        </dl>

        <div className="welcome__actions rise" style={rise(2)}>
          <Link className="welcome__go" href="/map">
            <span className="welcome__arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </span>
            เข้าเยี่ยมชมเว็บไซต์
          </Link>
        </div>
      </div>

      <div className="welcome__foot">
        ภาพ: <span>เขื่อนภูมิพล จ.ตาก</span> · <span>PumpkinSky</span> /{" "}
        <a href="https://commons.wikimedia.org/wiki/File:Bhumibol_Dam_4.jpg" target="_blank" rel="noreferrer">
          Wikimedia Commons
        </a>{" "}
        · <span>CC BY-SA 4.0</span>
      </div>
    </main>
  );
}
