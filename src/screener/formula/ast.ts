export interface ASTNode {
  type: string;
  accept<T>(visitor: ASTVisitor<T>): T;
}

export type BinaryOperator =
  | "AND"
  | "OR"
  | "="
  | "!="
  | "<"
  | "<="
  | ">"
  | ">="
  | "+"
  | "-"
  | "*"
  | "/";

export type UnaryOperator = "NOT" | "-";

export class BinaryOpNode implements ASTNode {
  readonly type = "BinaryOp";
  constructor(
    public readonly operator: BinaryOperator,
    public readonly left: ASTNode,
    public readonly right: ASTNode,
  ) {}

  accept<T>(visitor: ASTVisitor<T>): T {
    return visitor.visitBinaryOp(this);
  }
}

export class UnaryOpNode implements ASTNode {
  readonly type = "UnaryOp";
  constructor(
    public readonly operator: UnaryOperator,
    public readonly operand: ASTNode,
  ) {}

  accept<T>(visitor: ASTVisitor<T>): T {
    return visitor.visitUnaryOp(this);
  }
}

export class MetricNode implements ASTNode {
  readonly type = "Metric";
  constructor(
    public readonly rawName: string,
    public readonly canonicalColumn: string,
    public readonly dataType: "numeric" | "text" = "numeric",
  ) {}

  accept<T>(visitor: ASTVisitor<T>): T {
    return visitor.visitMetric(this);
  }
}

export class NumberNode implements ASTNode {
  readonly type = "Number";
  constructor(public readonly value: string) {}

  accept<T>(visitor: ASTVisitor<T>): T {
    return visitor.visitNumber(this);
  }
}

export class StringNode implements ASTNode {
  readonly type = "String";
  constructor(public readonly value: string) {}

  accept<T>(visitor: ASTVisitor<T>): T {
    return visitor.visitString(this);
  }
}

export interface ASTVisitor<T> {
  visitBinaryOp(node: BinaryOpNode): T;
  visitUnaryOp(node: UnaryOpNode): T;
  visitMetric(node: MetricNode): T;
  visitNumber(node: NumberNode): T;
  visitString(node: StringNode): T;
}

export function calculateASTDepth(node: ASTNode): number {
  if (node instanceof BinaryOpNode) {
    return (
      1 + Math.max(calculateASTDepth(node.left), calculateASTDepth(node.right))
    );
  }
  if (node instanceof UnaryOpNode) {
    return 1 + calculateASTDepth(node.operand);
  }
  return 1;
}

export function calculateASTNodeCount(node: ASTNode): number {
  if (node instanceof BinaryOpNode) {
    return (
      1 + calculateASTNodeCount(node.left) + calculateASTNodeCount(node.right)
    );
  }
  if (node instanceof UnaryOpNode) {
    return 1 + calculateASTNodeCount(node.operand);
  }
  return 1;
}
