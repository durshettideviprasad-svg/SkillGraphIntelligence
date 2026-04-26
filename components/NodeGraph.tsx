"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import type { GraphEdge, GraphNode } from "@/types/domain";
import { getNodeVisualConfig, shouldShowNode } from "@/utils/graph-state";
import styles from "@/components/NodeGraph.module.css";

interface NodeGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  focusNodeId?: string;
  onNodeSelect?: (nodeId: string) => void;
  onTaskSelect?: (taskId: string) => void;
}

function nodeRadius(node: GraphNode, focused: boolean) {
  if (focused) return 74;
  if (node.kind === "user") return 74;
  if (node.kind === "jobRole") return 42;
  if (node.kind === "subSkill") return 36;
  if (node.kind === "task") return 22;
  return Math.max(28, Math.min(56, 18 + (node.demandScore ?? 46) * 0.22));
}

function nodeColor(node: GraphNode) {
  if (node.status === "completed" || node.status === "known") return "#31E368";
  if (node.status === "in_progress") return "#FFB547";
  if (node.status === "recommended") return "#C9A4FF";
  if (node.status === "locked") return "rgba(74, 85, 104, 0.4)";
  if (node.status === "active") return "#9DB6FF";
  if (node.status === "missing") return "#FF6D7D";
  if (node.status === "target") return "#C9A4FF";
  return "#9DB6FF";
}

export function NodeGraph({ nodes, edges, focusNodeId, onNodeSelect, onTaskSelect }: NodeGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [zoomLevel, setZoomLevel] = useState(1);
  const [tooltip, setTooltip] = useState<{
    node: GraphNode;
    left: number;
    top: number;
  } | null>(null);

  // Track zoom for LOD
  const zoomRef = useRef(1);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      setDimensions({
        width: entry.contentRect.width,
        height: entry.contentRect.height
      });
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !dimensions.width || !dimensions.height) return;

    const width = dimensions.width;
    const height = dimensions.height;
    const selection = d3.select(svg);
    selection.selectAll("*").remove();

    // LOD: Filter nodes based on current zoom level
    const visibleNodes = nodes.filter(n => shouldShowNode(n.kind, zoomRef.current));
    const visibleNodeIds = new Set(visibleNodes.map(n => n.id));
    const visibleEdges = edges.filter(
      e => visibleNodeIds.has(e.source as string) && visibleNodeIds.has(e.target as string)
    );

    const workingNodes = visibleNodes.map((node) => ({ ...node })) as Array<GraphNode & d3.SimulationNodeDatum>;
    const workingEdges = visibleEdges.map((edge) => ({ ...edge })) as Array<GraphEdge & d3.SimulationLinkDatum<GraphNode>>;

    // Zoom handler
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.15, 4])
      .on("zoom", (event) => {
        mainGroup.attr("transform", event.transform);
        zoomRef.current = event.transform.k;
        setZoomLevel(event.transform.k);
      });

    selection.call(zoom);

    const mainGroup = selection.append("g");

    // Defs — glow filters
    const defs = selection.append("defs");

    const glowGreen = defs.append("filter").attr("id", "glow-green");
    glowGreen.append("feGaussianBlur").attr("stdDeviation", 8).attr("result", "coloredBlur");
    const mergeGreen = glowGreen.append("feMerge");
    mergeGreen.append("feMergeNode").attr("in", "coloredBlur");
    mergeGreen.append("feMergeNode").attr("in", "SourceGraphic");

    const glowPurple = defs.append("filter").attr("id", "glow-purple");
    glowPurple.append("feGaussianBlur").attr("stdDeviation", 6).attr("result", "coloredBlur");
    const mergePurple = glowPurple.append("feMerge");
    mergePurple.append("feMergeNode").attr("in", "coloredBlur");
    mergePurple.append("feMergeNode").attr("in", "SourceGraphic");

    const glowAmber = defs.append("filter").attr("id", "glow-amber");
    glowAmber.append("feGaussianBlur").attr("stdDeviation", 5).attr("result", "coloredBlur");
    const mergeAmber = glowAmber.append("feMerge");
    mergeAmber.append("feMergeNode").attr("in", "coloredBlur");
    mergeAmber.append("feMergeNode").attr("in", "SourceGraphic");

    const simulation = d3
      .forceSimulation(workingNodes)
      .force(
        "link",
        d3
          .forceLink(workingEdges)
          .id((node) => (node as GraphNode).id)
          .distance((edge) => {
            const kind = (edge as GraphEdge).kind;
            if (kind === "HAS_SUBSKILL") return 100;
            if (kind === "HAS_TASK") return 70;
            if (kind === "RELATED_TO") return 150;
            return 210;
          })
          .strength((edge) => {
            const kind = (edge as GraphEdge).kind;
            if (kind === "HAS_SUBSKILL") return 0.6;
            if (kind === "HAS_TASK") return 0.7;
            return (edge as GraphEdge).kind === "RELATED_TO" ? 0.46 : 0.25;
          })
      )
      .force("charge", d3.forceManyBody().strength(-420))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force(
        "collision",
        d3.forceCollide((node) =>
          nodeRadius(node as GraphNode, (node as GraphNode).id === focusNodeId) + 14
        )
      );

    // Edges
    const link = mainGroup
      .append("g")
      .attr("class", styles.linkLayer)
      .selectAll("line")
      .data(workingEdges)
      .enter()
      .append("line")
      .attr("stroke", (edge) => {
        const kind = (edge as GraphEdge).kind;
        if (kind === "REQUIRES") return "rgba(202, 161, 255, 0.48)";
        if (kind === "HAS_SUBSKILL") return "rgba(157, 182, 255, 0.2)";
        if (kind === "HAS_TASK") return "rgba(49, 227, 104, 0.18)";
        if (kind === "IN_PROGRESS") return "rgba(255, 181, 71, 0.4)";
        return "rgba(140, 176, 255, 0.36)";
      })
      .attr("stroke-width", (edge) =>
        Math.max(1.2, ((edge as GraphEdge).weight ?? 0.4) * 3)
      )
      .attr("stroke-dasharray", (edge) =>
        (edge as GraphEdge).kind === "REQUIRES" ? "6 8" : null
      );

    // Nodes
    const node = mainGroup
      .append("g")
      .selectAll("g")
      .data(workingNodes)
      .enter()
      .append("g")
      .attr("cursor", "pointer")
      .call(
        d3
          .drag<SVGGElement, GraphNode & d3.SimulationNodeDatum>()
          .on("start", (event, draggedNode) => {
            if (!event.active) simulation.alphaTarget(0.2).restart();
            draggedNode.fx = draggedNode.x;
            draggedNode.fy = draggedNode.y;
          })
          .on("drag", (_event, draggedNode) => {
            draggedNode.fx = _event.x;
            draggedNode.fy = _event.y;
          })
          .on("end", (event, draggedNode) => {
            if (!event.active) simulation.alphaTarget(0);
            draggedNode.fx = null;
            draggedNode.fy = null;
          })
      );

    // Circles with visual config
    node
      .append("circle")
      .attr("r", (graphNode) => nodeRadius(graphNode, graphNode.id === focusNodeId))
      .attr("fill", (graphNode) => {
        const color = d3.color(nodeColor(graphNode));
        const config = getNodeVisualConfig(
          graphNode.status === "known" ? "completed" : (graphNode.status as any) ?? "active",
          graphNode.kind
        );
        color!.opacity = graphNode.id === focusNodeId ? 0.24 : config.fillOpacity;
        return color?.formatRgb() ?? "rgba(157, 182, 255, 0.16)";
      })
      .attr("stroke", (graphNode) => nodeColor(graphNode))
      .attr("stroke-width", (graphNode) =>
        graphNode.id === focusNodeId ? 3 : graphNode.kind === "task" ? 1 : 1.4
      )
      .attr("class", (graphNode) => {
        const classes: string[] = [];
        if (graphNode.status === "completed" || graphNode.status === "known")
          classes.push(styles.nodeGlow);
        if (graphNode.status === "in_progress") classes.push(styles.nodePulseWarm);
        if (graphNode.status === "recommended") classes.push(styles.nodeRecommended);
        if (graphNode.status === "active") classes.push(styles.nodePulse);
        if (graphNode.status === "locked") classes.push(styles.nodeDimmed);
        return classes.join(" ");
      })
      .attr("filter", (graphNode) => {
        if (graphNode.status === "completed" || graphNode.status === "known")
          return "url(#glow-green)";
        if (graphNode.status === "in_progress") return "url(#glow-amber)";
        if (graphNode.status === "recommended") return "url(#glow-purple)";
        return null;
      });

    // Labels
    node
      .append("text")
      .text((graphNode) => {
        if (graphNode.kind === "task" && zoomRef.current < 0.8) return "";
        return graphNode.label;
      })
      .attr("text-anchor", "middle")
      .attr("dy", (graphNode) =>
        graphNode.id === focusNodeId ? -4 : graphNode.kind === "task" ? -2 : 0
      )
      .attr("fill", "#F3F6FF")
      .attr("font-size", (graphNode) => {
        if (graphNode.id === focusNodeId) return 18;
        if (graphNode.kind === "task") return 9;
        if (graphNode.kind === "subSkill") return 11;
        return 13;
      })
      .attr("font-weight", 600);

    node
      .append("text")
      .text((graphNode) => {
        if (graphNode.kind === "task") return "";
        return graphNode.subtitle ?? "";
      })
      .attr("text-anchor", "middle")
      .attr("dy", (graphNode) => (graphNode.id === focusNodeId ? 20 : 18))
      .attr("fill", "rgba(168, 176, 204, 0.82)")
      .attr("font-size", 11)
      .attr("letter-spacing", "0.08em");

    // Click handler
    node.on("click", (_event, graphNode) => {
      if (graphNode.kind === "task") {
        onTaskSelect?.(graphNode.id);
      } else {
        onNodeSelect?.(graphNode.id);
      }

      // Personalization tracking
      fetch("/api/personalization", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodeId: graphNode.id,
          action: "click"
        })
      }).catch(() => {});
    });

    node
      .on("mouseenter", (event, graphNode) => {
        setTooltip({
          node: graphNode,
          left: event.offsetX + 16,
          top: event.offsetY + 16
        });

        // Track hover for personalization
        fetch("/api/personalization", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nodeId: graphNode.id,
            action: "hover"
          })
        }).catch(() => {});
      })
      .on("mousemove", (event, graphNode) => {
        setTooltip({
          node: graphNode,
          left: event.offsetX + 16,
          top: event.offsetY + 16
        });
      })
      .on("mouseleave", () => {
        setTooltip(null);
      });

    simulation.on("tick", () => {
      link
        .attr("x1", (edge) =>
          (edge.source as GraphNode & d3.SimulationNodeDatum).x ?? width / 2
        )
        .attr("y1", (edge) =>
          (edge.source as GraphNode & d3.SimulationNodeDatum).y ?? height / 2
        )
        .attr("x2", (edge) =>
          (edge.target as GraphNode & d3.SimulationNodeDatum).x ?? width / 2
        )
        .attr("y2", (edge) =>
          (edge.target as GraphNode & d3.SimulationNodeDatum).y ?? height / 2
        );

      node.attr(
        "transform",
        (graphNode) =>
          `translate(${graphNode.x ?? width / 2}, ${graphNode.y ?? height / 2})`
      );
    });

    return () => {
      simulation.stop();
    };
  }, [
    dimensions.height,
    dimensions.width,
    edges,
    focusNodeId,
    nodes,
    onNodeSelect,
    onTaskSelect,
    zoomLevel
  ]);

  return (
    <div className={styles.container} ref={containerRef}>
      <svg ref={svgRef} className={styles.svg} />

      {/* LOD indicator */}
      <div className={styles.lodIndicator}>
        <span>{Math.round(zoomLevel * 100)}%</span>
        {zoomLevel < 0.3 && <span className={styles.lodLabel}>Skills only</span>}
        {zoomLevel >= 0.3 && zoomLevel < 0.5 && (
          <span className={styles.lodLabel}>+ SubSkills</span>
        )}
        {zoomLevel >= 0.5 && (
          <span className={styles.lodLabel}>Full detail</span>
        )}
      </div>

      {tooltip ? (
        <div
          className={styles.tooltip}
          style={{ left: tooltip.left, top: tooltip.top }}
        >
          <strong>{tooltip.node.label}</strong>
          <div className={styles.meta}>
            <span>{tooltip.node.subtitle}</span>
            {tooltip.node.skillLevel && (
              <span className={styles.levelBadge}>
                {" "}
                • {tooltip.node.skillLevel}
              </span>
            )}
          </div>
          {tooltip.node.kind === "task" && (
            <div className={styles.taskMeta}>
              {tooltip.node.priority && (
                <span
                  className={
                    tooltip.node.priority === "high"
                      ? styles.priorityHigh
                      : styles.priorityMed
                  }
                >
                  {tooltip.node.priority} priority
                </span>
              )}
            </div>
          )}
          {tooltip.node.status === "locked" && (
            <div className={styles.advisory}>
              🔒 <strong>Advisory:</strong> Complete prerequisites to unlock
              this node.
            </div>
          )}
          {tooltip.node.status === "in_progress" && (
            <div className={styles.inProgressBadge}>
              ⚡ <strong>In Progress</strong>
            </div>
          )}
          {tooltip.node.description ? <p>{tooltip.node.description}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
