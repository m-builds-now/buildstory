"use client";

import { memo } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, CircleAlert, Code2, FileCode2, Flag, MessageSquare, Terminal } from "lucide-react";
import { EVENT_LABELS, type StoryEvent } from "../../lib/story";
import styles from "./replay.module.css";

const kinds = {
  prompt: { icon: MessageSquare, color: "#52772e" },
  change: { icon: FileCode2, color: "#386f92" },
  code: { icon: Code2, color: "#386f92" },
  command: { icon: Terminal, color: "#865e1e" },
  failure: { icon: CircleAlert, color: "#a52a24" },
  verification: { icon: Check, color: "#28603d" },
  completion: { icon: Flag, color: "#28603d" },
} satisfies Record<StoryEvent["kind"], { icon: typeof Terminal; color: string }>;

type ActivityMapProps = {
  events: StoryEvent[];
  chapter: number;
  onSelect: (index: number) => void;
};

function graphPoint(index: number, count: number) {
  if (count === 1) return { x: 260, y: 124 };
  const angle = Math.PI * 2 * index / count - Math.PI / 2;
  const radiusX = 170 + (index % 2) * 15;
  return { x: 260 + Math.cos(angle) * radiusX, y: 132 + Math.sin(angle) * 87 };
}

function activityPath(from: ReturnType<typeof graphPoint>, to: ReturnType<typeof graphPoint>) {
  const middle = (from.x + to.x) / 2;
  return `M ${from.x} ${from.y} C ${middle} ${from.y}, ${middle} ${to.y}, ${to.x} ${to.y}`;
}

export const ActivityMap = memo(function ActivityMap({ events, chapter, onSelect }: ActivityMapProps) {
  const reduceMotion = useReducedMotion();
  const height = 280;
  const points = events.map((_, index) => graphPoint(index, events.length));

  return (
    <section className={styles.map} aria-label="Activity map">
      <div className="relative z-1 flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-5">
        <h3 className="text-sm font-semibold">Activity map</h3>
        <span className="font-mono text-xs text-muted">{chapter + 1} / {events.length} events</span>
      </div>
      <svg viewBox={`0 0 520 ${height}`} className="mx-auto block w-full max-w-[580px] flex-1" aria-label="Chronological connections between story events">
        {points.slice(1).map((point, index) => (
          <motion.path
            key={events[index + 1].id}
            d={activityPath(points[index], point)}
            fill="none"
            stroke={index + 1 === chapter ? "#426227" : index < chapter ? "#758269" : "#a4ae98"}
            strokeDasharray={index >= chapter ? "4 7" : undefined}
            strokeWidth={index + 1 === chapter ? 2 : 1}
            animate={{ opacity: index <= chapter ? 1 : 0.65 }}
            transition={{ duration: reduceMotion ? 0 : 0.22 }}
          />
        ))}
        {events.map((event, index) => {
          const { x, y } = points[index];
          const { icon: Icon, color } = kinds[event.kind];
          const current = index === chapter;
          const captionLimit = events.length > 8 ? 12 : 18;
          const caption = event.title.length > captionLimit ? `${event.title.slice(0, captionLimit - 1)}…` : event.title;
          return (
            <g
              key={event.id}
              transform={`translate(${x}, ${y})`}
              role="button"
              tabIndex={0}
              aria-label={`Event ${index + 1}: ${event.title}`}
              aria-current={current ? "step" : undefined}
              className={styles.mapNode}
              onClick={() => onSelect(index)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(index);
                }
              }}
            >
              <motion.g animate={{ opacity: index <= chapter ? 1 : 0.76 }} transition={{ duration: reduceMotion ? 0 : 0.22 }}>
                <title>{event.title}</title>
                <circle r="32" fill="transparent" />
                {current && <circle r="30" fill="#426227" fillOpacity="0.09" stroke="#426227" strokeOpacity="0.3" />}
                <circle className={styles.nodeRing} r="23" fill={current ? "#d9eeaf" : "#fbfbf5"} stroke={current ? "#426227" : color} strokeWidth={current ? 2.4 : 1.2} />
                <Icon x={-10} y={-10} size={20} color={current ? "#426227" : color} aria-hidden="true" />
                <text y="43" textAnchor="middle" fill={current ? "#243e18" : "#44513e"} className={styles.nodeLabel} aria-hidden="true">
                  {caption}
                </text>
              </motion.g>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border px-4 py-3 text-xs text-muted sm:px-5" aria-label="Event types">
        {Array.from(new Set(events.map(({ kind }) => kind))).map((kind) => (
          <span key={kind} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="size-1.5 rounded-full" style={{ background: kinds[kind].color }} />
            {EVENT_LABELS[kind]}
          </span>
        ))}
      </div>
    </section>
  );
});
