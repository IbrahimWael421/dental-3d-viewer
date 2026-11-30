const toothNames = {
  'central-incisor': 'Central incisor',
  'lateral-incisor': 'Lateral incisor',
  canine: 'Canine',
  'first-premolar': 'First premolar',
  'second-premolar': 'Second premolar',
  'first-molar': 'First molar',
  'second-molar': 'Second molar',
};

// IDs and FMA concepts are embedded in the inspected OrganUI GLB extras.
// FDI quadrants: 1/2 upper right/left; 3/4 lower left/right.
export const toothMapping = Object.fromEntries(
  Object.entries({
    'upper-right-central-incisor': ['11', 'FMA55681'], 'upper-right-lateral-incisor': ['12', 'FMA55680'],
    'upper-right-canine': ['13', 'FMA55798'], 'upper-right-first-premolar': ['14', 'FMA55689'],
    'upper-right-second-premolar': ['15', 'FMA55688'], 'upper-right-first-molar': ['16', 'FMA55698'],
    'upper-right-second-molar': ['17', 'FMA55697'], 'upper-left-central-incisor': ['21', 'FMA55682'],
    'upper-left-lateral-incisor': ['22', 'FMA55683'], 'upper-left-canine': ['23', 'FMA55799'],
    'upper-left-first-premolar': ['24', 'FMA55690'], 'upper-left-second-premolar': ['25', 'FMA55691'],
    'upper-left-first-molar': ['26', 'FMA55699'], 'upper-left-second-molar': ['27', 'FMA55700'],
    'lower-left-central-incisor': ['31', 'FMA57143'], 'lower-left-lateral-incisor': ['32', 'FMA57141'],
    'lower-left-canine': ['33', 'FMA55687'], 'lower-left-first-premolar': ['34', 'FMA55693'],
    'lower-left-second-premolar': ['35', 'FMA55692'], 'lower-left-first-molar': ['36', 'FMA55704'],
    'lower-left-second-molar': ['37', 'FMA55703'], 'lower-right-central-incisor': ['41', 'FMA57142'],
    'lower-right-lateral-incisor': ['42', 'FMA57140'], 'lower-right-canine': ['43', 'FMA55686'],
    'lower-right-first-premolar': ['44', 'FMA55694'], 'lower-right-second-premolar': ['45', 'FMA55695'],
    'lower-right-first-molar': ['46', 'FMA55705'], 'lower-right-second-molar': ['47', 'FMA55706'],
  }).map(([id, [number, fma]]) => [id, { toothNumber: number, fma }]),
);

export function makeStructureRecord(object) {
  const id = object.userData.structureId || object.name;
  const tooth = toothMapping[id];
  const parts = id.split('-');
  const jaw = id.startsWith('upper-') || id.includes('maxilla') ? 'Upper'
    : id.startsWith('lower-') || id === 'mandible' ? 'Lower' : '—';
  const side = parts.includes('right') ? 'right' : parts.includes('left') ? 'left' : '';
  const kind = tooth ? 'Tooth' : id.includes('gum') ? 'Gingiva' : 'Jaw bone';
  const part = parts.slice(jaw === 'Upper' || jaw === 'Lower' ? 1 : 0).join('-');
  const name = tooth ? toothNames[parts.slice(-2).join('-')] || toothNames[parts.at(-1)]
    : id === 'upper-gum' ? 'Upper gingiva' : id === 'lower-gum' ? 'Lower gingiva'
      : id === 'right-maxilla' ? 'Right maxilla' : id === 'left-maxilla' ? 'Left maxilla' : 'Mandible';
  return {
    id, name, kind, jaw, side, toothNumber: tooth?.toothNumber ?? null,
    fma: tooth?.fma ?? object.userData.fma ?? null,
    element: object.userData.elements?.join(', ') ?? '—', mesh: object, meshUuid: object.uuid,
    selectable: Boolean(object.isMesh),
  };
}

export function formatSide(side) {
  return side ? `${side[0].toUpperCase()}${side.slice(1)} side` : '';
}
