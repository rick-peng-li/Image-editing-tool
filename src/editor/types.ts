export type ToolType = 
  | 'drag' 
  | 'zoom-in' 
  | 'zoom-out' 
  | 'text' 
  | 'brush' 
  | 'line' 
  | 'rect' 
  | 'circle';

export interface Point {
  x: number;
  y: number;
}

export interface BaseShape {
  id: string;
  type: string;
  color: string;
  strokeWidth: number;
  fill?: boolean; // For shapes
}

export interface BrushPath extends BaseShape {
  type: 'brush';
  points: Point[];
  lineCap?: 'round' | 'square';
}

export interface LineShape extends BaseShape {
  type: 'line';
  start: Point;
  end: Point;
}

export interface RectShape extends BaseShape {
  type: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EllipseShape extends BaseShape {
  type: 'ellipse';
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface TextShape extends BaseShape {
  type: 'text';
  x: number;
  y: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  align?: 'left' | 'center' | 'right';
  maxWidth?: number;
}

export type Shape = BrushPath | LineShape | RectShape | EllipseShape | TextShape;

export interface EditorState {
  shapes: Shape[];
  rotation: number; // 0, 90, 180, 270
}
