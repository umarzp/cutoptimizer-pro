export interface PartInput {
  id: string;
  name: string;
  width: number;
  length: number;
  quantity: number;
  color: string;
}

export interface PlacedPart {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
}

export interface Sheet {
  id: string;
  w: number;
  h: number;
  placedParts: PlacedPart[];
  freeRects: { x: number; y: number; w: number; h: number }[];
  usedArea: number;
}

type Heuristic = 'BSSF' | 'BLSF' | 'BAF' | 'TOP_LEFT';
type SortMethod = 'AREA' | 'PERIMETER' | 'MAX_SIDE' | 'WIDTH';

export async function optimize(
  parts: PartInput[],
  sheetW: number,
  sheetH: number,
  allowRotation: boolean = true,
  onProgress?: (progress: number) => void,
  heuristicPref: string = 'ALL',
  sortPref: string = 'ALL'
): Promise<Sheet[]> {
  const flatParts: {
    id: string;
    name: string;
    w: number;
    h: number;
    color: string;
  }[] = [];
  parts.forEach((p) => {
    for (let i = 0; i < p.quantity; i++) {
      flatParts.push({
        id: `${p.id}-${i}`,
        name: p.name,
        w: p.width,
        h: p.length,
        color: p.color,
      });
    }
  });

  if (flatParts.length === 0) return [];

  let bestSheets: Sheet[] | null = null;
  let minSheets = Infinity;
  let bestFitness = -1;

  const heuristics: Heuristic[] = heuristicPref === 'ALL' ? ['BSSF', 'BLSF', 'BAF', 'TOP_LEFT'] : [heuristicPref as Heuristic];
  const sortMethods: SortMethod[] = sortPref === 'ALL' ? ['AREA', 'PERIMETER', 'MAX_SIDE', 'WIDTH'] : [sortPref as SortMethod];
  const totalCombinations = heuristics.length * sortMethods.length;
  let completed = 0;

  let bestSequence = flatParts;
  let bestHeuristic = heuristics[0];

  for (const sortMethod of sortMethods) {
    for (const heuristic of heuristics) {
      const sortedParts = getSortedParts(flatParts, sortMethod);
      const sheets = pack(sortedParts, sheetW, sheetH, heuristic, allowRotation);

      const fitness = calculatePackingFitness(sheets, sheetW, sheetH);
      if (sheets.length < minSheets) {
        minSheets = sheets.length;
        bestSheets = sheets;
        bestFitness = fitness;
        bestSequence = sortedParts;
        bestHeuristic = heuristic;
      } else if (sheets.length === minSheets) {
        if (fitness > bestFitness) {
          bestSheets = sheets;
          bestFitness = fitness;
          bestSequence = sortedParts;
          bestHeuristic = heuristic;
        }
      }
      
      completed++;
      if (onProgress) onProgress((completed / totalCombinations) * 50);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  // Intelligent search (Simulated Annealing)
  const TIME_LIMIT = 4000; // ms
  const start = Date.now();
  let currentSequence = [...bestSequence];
  let currentHeuristic = bestHeuristic;
  let currentFitness = bestFitness;
  let temp = 10.0;
  const coolingRate = 0.999;
  
  let iterations = 0;

  while (Date.now() - start < TIME_LIMIT) {
    iterations++;
    const nextSeq = [...currentSequence];
    
    // Advanced Mutation
    const mutationType = Math.random();
    if (mutationType < 0.4) {
      // Swap 1 to 3 pairs
      const numSwaps = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < numSwaps; i++) {
        const idx1 = Math.floor(Math.random() * nextSeq.length);
        const idx2 = Math.floor(Math.random() * nextSeq.length);
        const tempVal = nextSeq[idx1];
        nextSeq[idx1] = nextSeq[idx2];
        nextSeq[idx2] = tempVal;
      }
    } else if (mutationType < 0.7) {
      // Insert
      const idx1 = Math.floor(Math.random() * nextSeq.length);
      const idx2 = Math.floor(Math.random() * nextSeq.length);
      const [item] = nextSeq.splice(idx1, 1);
      nextSeq.splice(idx2, 0, item);
    } else if (mutationType < 0.9) {
      // Reverse subsegment
      const idx1 = Math.floor(Math.random() * nextSeq.length);
      const idx2 = Math.floor(Math.random() * nextSeq.length);
      const startIdx = Math.min(idx1, idx2);
      const endIdx = Math.max(idx1, idx2);
      const sub = nextSeq.splice(startIdx, endIdx - startIdx + 1);
      nextSeq.splice(startIdx, 0, ...sub.reverse());
    } else {
      // Completely random shuffle of a small window
      const windowSize = Math.min(nextSeq.length, 3 + Math.floor(Math.random() * 6));
      const startIdx = Math.floor(Math.random() * (nextSeq.length - windowSize + 1));
      const sub = nextSeq.splice(startIdx, windowSize);
      sub.sort(() => Math.random() - 0.5);
      nextSeq.splice(startIdx, 0, ...sub);
    }
    
    // Occasionally try a different heuristic
    const heuristic = Math.random() < 0.2 ? heuristics[Math.floor(Math.random() * heuristics.length)] : currentHeuristic;
    const sheets = pack(nextSeq, sheetW, sheetH, heuristic, allowRotation);
    
    const fitness = calculatePackingFitness(sheets, sheetW, sheetH);
    
    const scoreDiff = fitness - currentFitness;
    const isAccepted = scoreDiff > 0 || Math.random() < Math.exp(scoreDiff * 10 / temp);

    if (isAccepted) {
      currentSequence = nextSeq;
      currentHeuristic = heuristic;
      currentFitness = fitness;
      
      if (sheets.length < minSheets || (sheets.length === minSheets && fitness > bestFitness)) {
        minSheets = sheets.length;
        bestSheets = sheets;
        bestFitness = fitness;
      }
    }
    
    temp *= coolingRate;
    
    if (iterations % 100 === 0 && onProgress) {
      const elapsed = Date.now() - start;
      onProgress(50 + (elapsed / TIME_LIMIT) * 50);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  if (onProgress) onProgress(100);
  return bestSheets || [];
}

function getSortedParts(
  parts: { id: string; name: string; w: number; h: number; color: string }[],
  method: SortMethod,
) {
  const sorted = [...parts];
  sorted.sort((a, b) => {
    switch (method) {
      case 'AREA': {
        const areaA = a.w * a.h;
        const areaB = b.w * b.h;
        if (areaA !== areaB) return areaB - areaA;
        return Math.max(b.w, b.h) - Math.max(a.w, a.h);
      }
      case 'PERIMETER': {
        const perimA = a.w + a.h;
        const perimB = b.w + b.h;
        if (perimA !== perimB) return perimB - perimA;
        return Math.max(b.w, b.h) - Math.max(a.w, a.h);
      }
      case 'MAX_SIDE': {
        const maxA = Math.max(a.w, a.h);
        const maxB = Math.max(b.w, b.h);
        if (maxA !== maxB) return maxB - maxA;
        return Math.min(b.w, b.h) - Math.min(a.w, a.h);
      }
      case 'WIDTH': {
        if (a.w !== b.w) return b.w - a.w;
        return b.h - a.h;
      }
    }
  });
  return sorted;
}

function pack(
  parts: { id: string; name: string; w: number; h: number; color: string }[],
  sheetW: number,
  sheetH: number,
  heuristic: Heuristic,
  allowRotation: boolean
): Sheet[] {
  const sheets: Sheet[] = [];

  for (const part of parts) {
    let placed = false;
    for (const sheet of sheets) {
      const result = evaluatePlacePartMaxRects(sheet, part, heuristic, allowRotation);
      if (result) {
        applyPlacement(sheet, part, result.node, result.rotated);
        placed = true;
        break;
      }
    }

    if (!placed) {
      const newSheet: Sheet = {
        id: `sheet-${sheets.length + 1}`,
        w: sheetW,
        h: sheetH,
        placedParts: [],
        freeRects: [{ x: 0, y: 0, w: sheetW, h: sheetH }],
        usedArea: 0,
      };
      const result = evaluatePlacePartMaxRects(newSheet, part, heuristic, allowRotation);
      if (result) {
        applyPlacement(newSheet, part, result.node, result.rotated);
      }
      sheets.push(newSheet);
    }
  }

  return sheets;
}

function evaluatePlacePartMaxRects(
  sheet: Sheet,
  part: { id: string; name: string; w: number; h: number; color: string },
  heuristic: Heuristic,
  allowRotation: boolean
): { score1: number; score2: number; rotated: boolean; node: { x: number; y: number; w: number; h: number } } | null {
  let bestRectIdx = -1;
  let bestScore1 = Infinity;
  let bestScore2 = Infinity;
  let bestRotated = false;
  let bestNode = { x: 0, y: 0, w: 0, h: 0 };

  for (let i = 0; i < sheet.freeRects.length; i++) {
    const fr = sheet.freeRects[i];

    // Try unrotated
    if (part.w <= fr.w && part.h <= fr.h) {
      const score = calculateScore(fr, part.w, part.h, heuristic);
      if (
        score.score1 < bestScore1 ||
        (score.score1 === bestScore1 && score.score2 < bestScore2)
      ) {
        bestRectIdx = i;
        bestScore1 = score.score1;
        bestScore2 = score.score2;
        bestRotated = false;
        bestNode = { x: fr.x, y: fr.y, w: part.w, h: part.h };
      }
    }

    // Try rotated
    if (allowRotation && part.h <= fr.w && part.w <= fr.h) {
      const score = calculateScore(fr, part.h, part.w, heuristic);
      if (
        score.score1 < bestScore1 ||
        (score.score1 === bestScore1 && score.score2 < bestScore2)
      ) {
        bestRectIdx = i;
        bestScore1 = score.score1;
        bestScore2 = score.score2;
        bestRotated = true;
        bestNode = { x: fr.x, y: fr.y, w: part.h, h: part.w };
      }
    }
  }

  if (bestRectIdx === -1) return null;

  return { score1: bestScore1, score2: bestScore2, rotated: bestRotated, node: bestNode };
}

function applyPlacement(
  sheet: Sheet,
  part: { id: string; name: string; w: number; h: number; color: string },
  node: { x: number; y: number; w: number; h: number },
  rotated: boolean
) {
  sheet.placedParts.push({
    id: part.id,
    name: part.name,
    color: part.color,
    x: node.x,
    y: node.y,
    w: node.w,
    h: node.h,
    rotated: rotated,
  });
  sheet.usedArea += node.w * node.h;

  let i = 0;
  let numRects = sheet.freeRects.length;
  while (i < numRects) {
    if (splitFreeNode(sheet.freeRects[i], node, sheet.freeRects)) {
      sheet.freeRects.splice(i, 1);
      numRects--;
    } else {
      i++;
    }
  }

  pruneFreeRects(sheet.freeRects);
}

function calculateScore(
  freeRect: { x: number; y: number; w: number; h: number },
  partW: number,
  partH: number,
  heuristic: Heuristic,
) {
  const leftoverW = freeRect.w - partW;
  const leftoverH = freeRect.h - partH;
  const shortSide = Math.min(leftoverW, leftoverH);
  const longSide = Math.max(leftoverW, leftoverH);
  const areaFit = freeRect.w * freeRect.h - partW * partH;

  switch (heuristic) {
    case 'BSSF':
      return { score1: shortSide, score2: longSide };
    case 'BLSF':
      return { score1: longSide, score2: shortSide };
    case 'BAF':
      return { score1: areaFit, score2: shortSide };
    case 'TOP_LEFT':
      return { score1: freeRect.y, score2: freeRect.x };
    default:
      return { score1: shortSide, score2: longSide };
  }
}

export function splitFreeNode(
  freeNode: { x: number; y: number; w: number; h: number },
  usedNode: { x: number; y: number; w: number; h: number },
  freeRects: { x: number; y: number; w: number; h: number }[],
): boolean {
  // Check intersection
  if (
    usedNode.x >= freeNode.x + freeNode.w ||
    usedNode.x + usedNode.w <= freeNode.x ||
    usedNode.y >= freeNode.y + freeNode.h ||
    usedNode.y + usedNode.h <= freeNode.y
  ) {
    return false;
  }

  // Split horizontally (top)
  if (usedNode.y > freeNode.y && usedNode.y < freeNode.y + freeNode.h) {
    const newNode = { ...freeNode };
    newNode.h = usedNode.y - newNode.y;
    freeRects.push(newNode);
  }

  // Split horizontally (bottom)
  if (usedNode.y + usedNode.h < freeNode.y + freeNode.h) {
    const newNode = { ...freeNode };
    newNode.y = usedNode.y + usedNode.h;
    newNode.h = freeNode.y + freeNode.h - (usedNode.y + usedNode.h);
    freeRects.push(newNode);
  }

  // Split vertically (left)
  if (usedNode.x > freeNode.x && usedNode.x < freeNode.x + freeNode.w) {
    const newNode = { ...freeNode };
    newNode.w = usedNode.x - newNode.x;
    freeRects.push(newNode);
  }

  // Split vertically (right)
  if (usedNode.x + usedNode.w < freeNode.x + freeNode.w) {
    const newNode = { ...freeNode };
    newNode.x = usedNode.x + usedNode.w;
    newNode.w = freeNode.x + freeNode.w - (usedNode.x + usedNode.w);
    freeRects.push(newNode);
  }

  return true;
}

export function pruneFreeRects(
  freeRects: { x: number; y: number; w: number; h: number }[],
) {
  for (let i = 0; i < freeRects.length; i++) {
    for (let j = i + 1; j < freeRects.length; j++) {
      if (isContained(freeRects[i], freeRects[j])) {
        freeRects.splice(i, 1);
        i--;
        break;
      }
      if (isContained(freeRects[j], freeRects[i])) {
        freeRects.splice(j, 1);
        j--;
      }
    }
  }
}

function isContained(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
) {
  return (
    a.x >= b.x &&
    a.y >= b.y &&
    a.x + a.w <= b.x + b.w &&
    a.y + a.h <= b.y + b.h
  );
}

export function rebuildSheet(sheetW: number, sheetH: number, placedParts: PlacedPart[]): { freeRects: {x:number, y:number, w:number, h:number}[], usedArea: number } {
  const freeRects = [{ x: 0, y: 0, w: sheetW, h: sheetH }];
  let usedArea = 0;
  for (const p of placedParts) {
    usedArea += p.w * p.h;
    let i = 0;
    let numRects = freeRects.length;
    while (i < numRects) {
      if (splitFreeNode(freeRects[i], p, freeRects)) {
        freeRects.splice(i, 1);
        numRects--;
      } else {
        i++;
      }
    }
    pruneFreeRects(freeRects);
  }
  return { freeRects, usedArea };
}

export function placePieceClosestTo(
  sheetW: number, 
  sheetH: number, 
  placedParts: PlacedPart[], 
  piece: PlacedPart, 
  targetX: number, 
  targetY: number
): PlacedPart | null {
  const { freeRects } = rebuildSheet(sheetW, sheetH, placedParts);
  
  let bestRect = null;
  let minDistance = Infinity;
  
  for (const fr of freeRects) {
    if (piece.w <= fr.w && piece.h <= fr.h) {
      // The piece can be placed anywhere within the free rect
      const minX = fr.x;
      const maxX = fr.x + fr.w - piece.w;
      const minY = fr.y;
      const maxY = fr.y + fr.h - piece.h;
      
      // Find the closest valid point to the target
      const closestX = Math.max(minX, Math.min(targetX, maxX));
      const closestY = Math.max(minY, Math.min(targetY, maxY));
      
      const dist = Math.sqrt(Math.pow(closestX - targetX, 2) + Math.pow(closestY - targetY, 2));
      
      if (dist < minDistance) {
        minDistance = dist;
        bestRect = { x: closestX, y: closestY };
      }
    }
  }
  
  if (bestRect) {
    return { ...piece, x: bestRect.x, y: bestRect.y };
  }
  return null;
}

export function getNonOverlappingFreeRects(sheetW: number, sheetH: number, placedParts: PlacedPart[]) {
  let freeRects = [{ x: 0, y: 0, w: sheetW, h: sheetH }];
  
  for (const part of placedParts) {
    const nextFree: typeof freeRects = [];
    for (const fr of freeRects) {
      if (
        part.x < fr.x + fr.w &&
        part.x + part.w > fr.x &&
        part.y < fr.y + fr.h &&
        part.y + part.h > fr.y
      ) {
        if (part.y > fr.y) {
          nextFree.push({ x: fr.x, y: fr.y, w: fr.w, h: part.y - fr.y });
        }
        if (part.y + part.h < fr.y + fr.h) {
          nextFree.push({ x: fr.x, y: part.y + part.h, w: fr.w, h: fr.y + fr.h - (part.y + part.h) });
        }
        if (part.x > fr.x) {
          nextFree.push({ 
            x: fr.x, 
            y: Math.max(fr.y, part.y), 
            w: part.x - fr.x, 
            h: Math.min(fr.y + fr.h, part.y + part.h) - Math.max(fr.y, part.y) 
          });
        }
        if (part.x + part.w < fr.x + fr.w) {
          nextFree.push({ 
            x: part.x + part.w, 
            y: Math.max(fr.y, part.y), 
            w: fr.x + fr.w - (part.x + part.w), 
            h: Math.min(fr.y + fr.h, part.y + part.h) - Math.max(fr.y, part.y) 
          });
        }
      } else {
        nextFree.push(fr);
      }
    }
    pruneFreeRects(nextFree);
    freeRects = nextFree;
  }
  
  return freeRects.filter(fr => fr.w >= 1 && fr.h >= 1);
}

function calculatePackingFitness(sheets: Sheet[], sheetW: number, sheetH: number): number {
  let fitness = 0;
  for (const sheet of sheets) {
    const fillRatio = sheet.usedArea / (sheetW * sheetH);
    fitness += Math.pow(fillRatio, 2);
  }
  return fitness;
}
