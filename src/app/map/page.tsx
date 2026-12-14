import type { Metadata } from "next";
import { Console } from "./console";

export const metadata: Metadata = {
  title: "แผนที่เหตุการณ์และสถานะเขื่อน · EWIM",
};

export default function MapPage() {
  return <Console />;
}
