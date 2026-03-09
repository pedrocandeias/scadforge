import type { NodeTypes } from '@xyflow/react';
import { SphereNode, CubeNode, CylinderNode, ConeNode, TorusNode, TextNode } from './nodes/PrimitiveNodes';
import { UnionNode, DifferenceNode, IntersectionNode } from './nodes/BooleanNodes';
import { TranslateNode, RotateNode, ScaleNode } from './nodes/TransformNodes';
import { AddNode, SubtractNode, MultiplyNode, DivideNode } from './nodes/MathNodes';
import { NumberNode, VectorNode, StringNode, BooleanValueNode } from './nodes/ValueNodes';
import { RerouteNode, CommentNode, CodeBlockNode } from './nodes/UtilityNodes';

export const nodeTypes: NodeTypes = {
  // Primitives
  sphere:       SphereNode,
  cube:         CubeNode,
  cylinder:     CylinderNode,
  cone:         ConeNode,
  torus:        TorusNode,
  text:         TextNode,

  // Booleans
  union:        UnionNode,
  difference:   DifferenceNode,
  intersection: IntersectionNode,

  // Transforms
  translate:    TranslateNode,
  rotate:       RotateNode,
  scale:        ScaleNode,

  // Math
  add:          AddNode,
  subtract:     SubtractNode,
  multiply:     MultiplyNode,
  divide:       DivideNode,

  // Values
  number:       NumberNode,
  vector3:      VectorNode,
  string:       StringNode,
  boolean:      BooleanValueNode,

  // Utilities
  reroute:      RerouteNode,
  comment:      CommentNode,
  'code-block': CodeBlockNode,
};
