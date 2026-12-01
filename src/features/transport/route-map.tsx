import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { LiveMap } from '@/features/live/live-map';
import { Radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import type { RouteChoice } from './api';
import { decodePolyline, thin } from './polyline';

/**
 * Seçili rotanın uygulama içi haritası: başlangıç (A), varış (B) ve güzergah. Adım çizgileri varsa yürüyüş noktalı,
 * toplu taşıma hat renginde çizilir (Google Haritalar gibi); yoksa tek çizgi.
 */
export function RouteMap({ route, walkOnly = false, height = 240 }: { route: RouteChoice | null; walkOnly?: boolean; height?: number }) {
  const { colors } = useTheme();
  const polyline = route?.polyline ?? null;
  const path = useMemo(() => (polyline ? thin(decodePolyline(polyline)) : []), [polyline]);
  const segments = useMemo(() => {
    const steps = route?.steps ?? [];
    if (!steps.some((s) => s.polylines.length > 0)) return walkOnly && path.length > 1 ? [{ coords: path, walk: true, color: null }] : undefined;
    return steps.flatMap((s) => s.polylines.map((pl) => ({ coords: thin(decodePolyline(pl)), walk: s.mode === 'walk', color: s.transit?.color ?? null })));
  }, [route, path, walkOnly]);
  if (path.length < 2) return null;
  const first = path[0];
  const last = path[path.length - 1];
  return (
    <View style={[styles.wrap, { height, borderColor: colors.border }]}>
      <LiveMap
        points={[
          { id: 'from', lat: first.lat, lng: first.lng, title: 'A', label: 'A' },
          { id: 'to', lat: last.lat, lng: last.lng, title: 'B', label: 'B' },
        ]}
        selectedId="to"
        onSelect={() => {}}
        path={segments ? undefined : path}
        segments={segments}
        topInset={0}
        bottomInset={0}
      />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' } });
