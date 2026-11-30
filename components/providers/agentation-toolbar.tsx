"use client";

import dynamic from "next/dynamic";

const Toolbar =
  process.env.NODE_ENV === "development"
    ? dynamic(() => import("agentation").then((module) => module.Agentation), { ssr: false })
    : () => null;

export function AgentationToolbar() {
  return <Toolbar />;
}
