export class BSTNode<T> {
  key: number;
  value: T;
  left: BSTNode<T> | null;
  right: BSTNode<T> | null;

  constructor(key: number, value: T) {
    this.key = key;
    this.value = value;
    this.left = null;
    this.right = null;
  }
}

export class BST<T> {
  root: BSTNode<T> | null;
  private count: number;

  constructor() {
    this.root = null;
    this.count = 0;
  }

  insert(key: number, value: T): boolean {
    const newNode = new BSTNode<T>(key, value);
    if (this.root === null) {
      this.root = newNode;
      this.count = 1;
      return true;
    }

    let current: BSTNode<T> | null = this.root;
    while (current !== null) {
      if (key === current.key) {
        return false;
      }
      if (key < current.key) {
        if (current.left === null) {
          current.left = newNode;
          this.count += 1;
          return true;
        }
        current = current.left;
      } else {
        if (current.right === null) {
          current.right = newNode;
          this.count += 1;
          return true;
        }
        current = current.right;
      }
    }

    return false;
  }

  inOrder(): T[] {
    const result: T[] = [];
    const stack: BSTNode<T>[] = [];
    let current = this.root;

    while (current !== null || stack.length > 0) {
      while (current !== null) {
        stack.push(current);
        current = current.left;
      }
      const node = stack.pop()!;
      result.push(node.value);
      current = node.right;
    }

    return result;
  }

  reverseInOrder(limit?: number): T[] {
    const result: T[] = [];
    if (limit !== undefined && limit <= 0) {
      return result;
    }
    const stack: BSTNode<T>[] = [];
    let current = this.root;

    while (current !== null || stack.length > 0) {
      while (current !== null) {
        stack.push(current);
        current = current.right;
      }
      const node = stack.pop()!;
      result.push(node.value);
      if (limit !== undefined && result.length >= limit) {
        break;
      }
      current = node.left;
    }

    return result;
  }

  rangeSearch(minKey: number, maxKey: number): T[] {
    const result: T[] = [];
    if (this.root === null || minKey > maxKey) {
      return result;
    }

    const stack: BSTNode<T>[] = [];
    let current: BSTNode<T> | null = this.root;

    while (current !== null || stack.length > 0) {
      while (current !== null) {
        if (current.key >= minKey) {
          stack.push(current);
          current = current.left;
        } else {
          current = current.right;
        }
      }

      if (stack.length === 0) {
        break;
      }

      const node = stack.pop()!;
      if (node.key > maxKey) {
        break;
      }
      if (node.key >= minKey && node.key <= maxKey) {
        result.push(node.value);
      }
      current = node.right;
    }

    return result;
  }

  min(): BSTNode<T> | null {
    if (this.root === null) {
      return null;
    }
    let current = this.root;
    while (current.left !== null) {
      current = current.left;
    }
    return current;
  }

  max(): BSTNode<T> | null {
    if (this.root === null) {
      return null;
    }
    let current = this.root;
    while (current.right !== null) {
      current = current.right;
    }
    return current;
  }

  height(): number {
    if (this.root === null) {
      return 0;
    }
    let maxDepth = 0;
    const stack: Array<{ node: BSTNode<T>; depth: number }> = [
      { node: this.root, depth: 1 },
    ];

    while (stack.length > 0) {
      const { node, depth } = stack.pop()!;
      if (depth > maxDepth) {
        maxDepth = depth;
      }
      if (node.left !== null) {
        stack.push({ node: node.left, depth: depth + 1 });
      }
      if (node.right !== null) {
        stack.push({ node: node.right, depth: depth + 1 });
      }
    }

    return maxDepth;
  }

  size(): number {
    return this.count;
  }
}
