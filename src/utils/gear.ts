import type { GearItem, PoiWaypoint, RouteFormInput, Stage } from '../types/route';

export function buildAdaptiveGearChecklist(
  input: RouteFormInput,
  stages: Stage[],
  pois: PoiWaypoint[]
): GearItem[] {
  const items: GearItem[] = [];
  const add = (
    id: string,
    category: GearItem['category'],
    name: string,
    detail: string,
    essential = true
  ) => {
    items.push({ id, category, name, detail, essential, checked: false });
  };

  const nights = input.nights;
  const hasRefugeOvernight = stages.some((s) => s.overnightType === 'refuge');
  const potableCount = pois.filter((p) => p.category === 'water_potable').length;
  const nonPotableCount = pois.filter((p) => p.category === 'water_non_potable').length;
  const hasPaidSites = pois.some((p) => p.category === 'paid_attraction');
  const totalKm = stages.reduce(
    (acc, s) => acc + (s.activeMode === 'trail' ? s.trailVariant.distanceKm : s.roadVariant.distanceKm),
    0
  );
  const potablePerStage = stages.length > 0 ? potableCount / stages.length : 0;
  const lowWater = potablePerStage < 1.2;

  // Calzado y Ropa
  add(
    'boots',
    'Calzado y Ropa',
    input.terrain === 'easy'
      ? 'Zapatillas de trail o trekking ligero'
      : 'Botas o zapatillas de montaña con buen agarre',
    'Ya domadas para evitar rozaduras',
    true
  );
  add(
    'socks',
    'Calzado y Ropa',
    `Calcetines técnicos de trekking (${Math.min(nights + 2, 4)} pares)`,
    'Sin costuras, preferiblemente lana merino o Coolmax',
    true
  );
  add(
    'rain-jacket',
    'Calzado y Ropa',
    'Chaqueta impermeable / membrana cortavientos',
    'Imprescindible incluso con buen parte meteorológico',
    true
  );

  if (input.season === 'winter') {
    add('thermal-layer', 'Calzado y Ropa', 'Camiseta térmica y malla interior', 'Primera capa transpirable de abrigo', true);
    add('down-jacket', 'Calzado y Ropa', 'Chaqueta de plumas o fibra cálida', 'Para paradas, cimas y tardes frías', true);
    add('gloves-beanie', 'Calzado y Ropa', 'Gorro, braga de cuello y guantes impermeables', 'Llevar un segundo par fino de repuesto', true);
    add('gaiters', 'Calzado y Ropa', 'Polainas y crampones ligeros / cadenas', 'Recomendado si hay nieve o hielo en cotas altas', false);
  } else if (input.season === 'summer') {
    add('sun-hat', 'Calzado y Ropa', 'Gorra o sombrero transpirable + gafas de sol', 'Protección UV en zonas sin sombra', true);
    add('light-layers', 'Calzado y Ropa', 'Camisetas transpirables de secado rápido', 'Más un forro polar ligero para la mañana/noche', true);
  } else {
    add('mid-layer', 'Calzado y Ropa', 'Forro polar o chaqueta ligera de entretiempo', 'Cambios térmicos entre valle y collados', true);
    add('buff', 'Calzado y Ropa', 'Braga de cuello y guantes finos', 'Útil con viento en crestas o primera hora', false);
  }

  // Agua y Nutrición
  const waterCapacity = input.season === 'summer' || lowWater ? '2,5 – 3 L' : '1,5 – 2 L';
  add(
    'water-bottles',
    'Agua y Nutrición',
    `Cantimploras o bolsa de hidratación (${waterCapacity})`,
    lowWater
      ? `¡Atención! Solo ${potableCount} fuente(s) potable(s) confirmada(s) en ${Math.round(totalKm)} km. Lleva capacidad extra.`
      : `Detectadas ${potableCount} fuente(s) potable(s) y ${nonPotableCount} punto(s) de agua no potable.`,
    true
  );
  if (lowWater || nonPotableCount > 0 || hasRefugeOvernight || input.season === 'summer') {
    add(
      'water-filter',
      'Agua y Nutrición',
      'Filtro de agua portátil o pastillas potabilizadoras',
      nonPotableCount > 0
        ? `Muy útil: hay ${nonPotableCount} fuente(s)/manantial(es) marcados como NO potables en el track.`
        : 'Plan B si alguna fuente natural está seca',
      lowWater || nonPotableCount > 0
    );
  }
  add(
    'snacks',
    'Agua y Nutrición',
    'Comida de marcha (frutos secos, barritas, fruta, bocadillo)',
    'Calcula 300–400 kcal extra de reserva energética',
    true
  );
  add(
    'electrolytes',
    'Agua y Nutrición',
    'Sales minerales / electrolitos',
    input.season === 'summer' ? 'Clave para evitar calambres con calor' : 'Útil en etapas con +800 m de desnivel',
    input.season === 'summer'
  );

  // Pernocta y Mochila
  const packSize = nights === 0 ? '20 – 25 L' : hasRefugeOvernight ? '35 – 45 L' : '30 – 38 L';
  add(
    'backpack',
    'Pernocta y Mochila',
    `Mochila de montaña (${packSize}) con funda impermeable`,
    'Ajuste lumbar cómodo para distribuir peso',
    true
  );
  if (nights > 0) {
    add(
      'sleeping-liner',
      'Pernocta y Mochila',
      hasRefugeOvernight ? 'Saco de dormir (confort 0°–5°C) + esterilla' : 'Saco sábana ligero (albergues)',
      hasRefugeOvernight
        ? 'Incluyes noche en refugio/zona intermedia'
        : 'Muchos albergues rurales requieren saco sábana por higiene',
      true
    );
    add(
      'flip-flops',
      'Pernocta y Mochila',
      'Chanclas o calzado ligero de descanso + toalla microfibra',
      'Para la ducha y descansar los pies en el pueblo',
      true
    );
    add(
      'toiletry',
      'Pernocta y Mochila',
      'Neceser compacto, jabón biodegradable y tapones para oídos',
      'Imprescindibles si duermes en habitación compartida',
      false
    );
  }
  add(
    'poles',
    'Pernocta y Mochila',
    'Bastones de trekking telescópicos',
    'Reducen hasta un 20% el impacto en rodillas en bajadas largas',
    false
  );

  // Seguridad y Orientación
  add(
    'gpx-phone',
    'Seguridad y Orientación',
    'Móvil con track GPX offline + batería externa (10.000 mAh)',
    'Descarga el GPX y los mapas offline antes de salir',
    true
  );
  add(
    'headlamp',
    'Seguridad y Orientación',
    'Linterna frontal con batería cargada',
    input.season === 'winter' || input.season === 'autumn'
      ? 'Obligatorio por horas limitadas de luz'
      : 'Imprescindible ante cualquier retraso imprevisto',
    true
  );
  add(
    'first-aid',
    'Seguridad y Orientación',
    'Botiquín básico + manta térmica de emergencia',
    'Compeed para ampollas, vendas, analgésico, antiséptico y silbato',
    true
  );
  add(
    'sunscreen',
    'Seguridad y Orientación',
    'Crema solar SPF 50+ y protector labial',
    'La radiación aumenta ~10% cada 1.000 m de altitud',
    true
  );
  add(
    'id-cash',
    'Seguridad y Orientación',
    hasPaidSites
      ? 'DNI, tarjeta sanitaria y efectivo/tarjeta para entradas'
      : 'DNI, tarjeta sanitaria / federativa y algo de efectivo',
    hasPaidSites
      ? 'Tu ruta incluye visita a un sitio de pago; lleva reserva o efectivo por si falla la cobertura'
      : 'En pequeños pueblos y refugios no siempre funciona el datáfono',
    true
  );

  return items;
}
