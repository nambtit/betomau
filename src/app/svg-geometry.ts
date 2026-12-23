// Mapping between client coordinates (CSS pixels of the window) and the user space of an <svg> element.

// The transform from the user space of a nested <svg> to the user space of its parent: the move to its
// x and y, then its viewBox fitted into its width and height by its preserveAspectRatio (none stretches;
// meet scales by the smaller ratio, slice by the larger, and the align value places the result at the
// min, mid or max of each axis). Without a usable viewBox it is only the move.
function viewportTransform(svg: SVGSVGElement): DOMMatrix {
  const x = svg.x.baseVal.value;
  const y = svg.y.baseVal.value;
  const matrix = new DOMMatrix([1, 0, 0, 1, x, y]);
  const viewBox = svg.hasAttribute('viewBox') ? svg.viewBox.baseVal : null;
  if (!viewBox || viewBox.width <= 0 || viewBox.height <= 0) return matrix;
  const width = svg.width.baseVal.value;
  const height = svg.height.baseVal.value;
  const { align, meetOrSlice } = svg.preserveAspectRatio.baseVal;
  let scaleX = width / viewBox.width;
  let scaleY = height / viewBox.height;
  let shareX = 0;
  let shareY = 0;
  // The align values from xMinYMin to xMaxYMax are numbered in order, x varying fastest
  // (xMinYMin, xMidYMin, xMaxYMin, xMinYMid, ...); none and unknown values stretch.
  const alignIndex = align - SVGPreserveAspectRatio.SVG_PRESERVEASPECTRATIO_XMINYMIN;
  if (alignIndex >= 0 && alignIndex <= 8) {
    const slice = meetOrSlice === SVGPreserveAspectRatio.SVG_MEETORSLICE_SLICE;
    scaleX = scaleY = slice ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
    shareX = (alignIndex % 3) / 2;
    shareY = Math.floor(alignIndex / 3) / 2;
  }
  const offsetX = (width - viewBox.width * scaleX) * shareX - viewBox.x * scaleX;
  const offsetY = (height - viewBox.height * scaleY) * shareY - viewBox.y * scaleY;
  return matrix.multiply(new DOMMatrix([scaleX, 0, 0, scaleY, offsetX, offsetY]));
}

// The transform from the user space of `svg` to client coordinates, or null when it is not rendered.
// An outermost <svg> uses its own screen matrix. A nested <svg> composes the screen matrix of its parent
// element (worked out the same way when the parent is itself an <svg>) with its own viewport transform:
// Firefox leaves that viewport transform (x, y and viewBox) out of a nested <svg>'s getScreenCTM(),
// while the screen matrix of a <g> parent is right in every engine.
function userToClient(svg: SVGSVGElement): DOMMatrix | null {
  const parent = svg.parentNode;
  if (!svg.ownerSVGElement || !(parent instanceof SVGGraphicsElement)) return screenMatrix(svg);
  const parentMatrix = parent instanceof SVGSVGElement ? userToClient(parent) : screenMatrix(parent);
  return parentMatrix ? parentMatrix.multiply(viewportTransform(svg)) : null;
}

// An element's getScreenCTM() as a DOMMatrix, or null when it is not rendered; Chromium returns the
// older SVGMatrix, whose multiply() only takes another SVGMatrix.
function screenMatrix(element: SVGGraphicsElement): DOMMatrix | null {
  const matrix = element.getScreenCTM();
  return matrix ? DOMMatrix.fromMatrix(matrix) : null;
}

/** The point in the user space of `svg` (its viewBox units) shown at a client point, or null when the
 * svg is not rendered or its transform cannot be inverted. Same result in Chromium, Firefox and WebKit,
 * for an outermost <svg> and for an <svg> nested in another. */
export function clientToUser(svg: SVGSVGElement, clientX: number, clientY: number): DOMPoint | null {
  const matrix = userToClient(svg);
  if (!matrix || !matrix.is2D || matrix.a * matrix.d - matrix.b * matrix.c === 0) return null;
  return new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
}
