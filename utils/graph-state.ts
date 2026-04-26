import type { GraphNode, NodeVisualConfig, TaskState } from "@/types/domain";

/**
 * Deterministic node state resolver for consistent Graph UI.
 * Prevents UI inconsistency bugs by centralizing the logic for node states.
 */
export function resolveNodeState(
  node: GraphNode,
  userData: {
    completedIds: Set<string>;
    unlockedIds: Set<string>;
    inProgressIds: Set<string>;
    recommendedIds: Set<string>;
  }
): TaskState {
  if (userData.completedIds.has(node.id)) {
    return "completed";
  }

  if (userData.inProgressIds.has(node.id)) {
    return "in_progress";
  }

  if (userData.recommendedIds.has(node.id)) {
    return "recommended";
  }

  if (userData.unlockedIds.has(node.id)) {
    return "active";
  }

  // Soft lock: Viewable but dimmed
  return "locked";
}

/**
 * Returns visual configuration for a node based on its state.
 * Use this consistently in graph rendering, task lists, etc.
 */
export function getNodeVisualConfig(state: TaskState, nodeKind: GraphNode["kind"]): NodeVisualConfig {
  // Base radius by node kind (LOD sizing)
  const baseRadius = nodeKind === "skill" ? 56
    : nodeKind === "subSkill" ? 36
    : nodeKind === "task" ? 22
    : nodeKind === "jobRole" ? 42
    : nodeKind === "user" ? 74
    : 32;

  switch (state) {
    case "completed":
      return {
        fillOpacity: 0.24,
        strokeColor: "#31E368",
        glowFilter: true,
        animationClass: "nodeGlow",
        radius: baseRadius
      };
    case "in_progress":
      return {
        fillOpacity: 0.2,
        strokeColor: "#FFB547",
        glowFilter: true,
        animationClass: "nodePulseWarm",
        radius: baseRadius
      };
    case "active":
      return {
        fillOpacity: 0.16,
        strokeColor: "#9DB6FF",
        glowFilter: false,
        animationClass: "nodePulse",
        radius: baseRadius
      };
    case "recommended":
      return {
        fillOpacity: 0.2,
        strokeColor: "#C9A4FF",
        glowFilter: true,
        animationClass: "nodeRecommended",
        radius: baseRadius
      };
    case "locked":
      return {
        fillOpacity: 0.06,
        strokeColor: "rgba(74, 85, 104, 0.4)",
        glowFilter: false,
        animationClass: "nodeDimmed",
        radius: baseRadius * 0.85
      };
    default:
      return {
        fillOpacity: 0.12,
        strokeColor: "#9DB6FF",
        glowFilter: false,
        animationClass: "",
        radius: baseRadius
      };
  }
}

/**
 * Level-of-Detail (LOD) visibility rules.
 * Prevents graph explosion when >200 nodes by hiding detail at low zoom.
 */
export function shouldShowNode(
  nodeKind: GraphNode["kind"],
  zoomLevel: number
): boolean {
  if (nodeKind === "skill" || nodeKind === "user" || nodeKind === "jobRole") {
    return true; // Always visible
  }

  if (nodeKind === "subSkill") {
    return zoomLevel >= 0.3;
  }

  if (nodeKind === "task") {
    return zoomLevel >= 0.5;
  }

  return true;
}
