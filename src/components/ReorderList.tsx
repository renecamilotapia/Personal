import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, LayoutAnimation, PanResponder, StyleSheet, Text, View } from 'react-native';

import { moveItem } from '@/lib/reorder';
import { spacing, useTheme } from '@/theme';

export interface ReorderItem {
  id: string;
  title: string;
  subtitle?: string;
}

interface Props {
  items: readonly ReorderItem[];
  onChange: (orderedIds: string[]) => void;
  /** Para desactivar el scroll del contenedor mientras se arrastra. */
  onDragActive?: (active: boolean) => void;
}

const ROW_HEIGHT = 64;

/** Posición visual de la fila `index` mientras la de `from` está sobre `hover`. */
function slotFor(index: number, from: number, hover: number): number {
  if (from < hover && index > from && index <= hover) return index - 1;
  if (hover < from && index >= hover && index < from) return index + 1;
  return index;
}

const animate = () => LayoutAnimation.configureNext(LayoutAnimation.create(150, 'easeInEaseOut', 'opacity'));

/**
 * Lista que se reordena arrastrando el asa ≡. Sin dependencias nativas:
 * PanResponder + Animated, con filas de alto fijo para calcular el hueco.
 * Con lector de pantalla, cada fila ofrece las acciones «Subir» y «Bajar».
 */
export function ReorderList({ items, onChange, onDragActive }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [drag, setDrag] = useState<{ from: number; hover: number } | null>(null);
  const [dy] = useState(() => new Animated.Value(0));

  const count = items.length;
  const clamp = (i: number) => Math.max(0, Math.min(count - 1, i));

  const moveBy = (from: number, delta: number) => {
    const to = clamp(from + delta);
    if (to === from) return;
    animate();
    onChange(moveItem(items, from, to).map((i) => i.id));
  };

  // Copia del estado de arrastre para los handlers del gesto (que no deben
  // depender de cuándo React aplica el setState).
  const dragRef = useRef<{ from: number; hover: number } | null>(null);
  const update = (next: { from: number; hover: number } | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  const handlers = {
    start: (index: number) => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      dy.setValue(0);
      update({ from: index, hover: index });
      onDragActive?.(true);
    },
    move: (dist: number) => {
      const d = dragRef.current;
      if (!d) return;
      dy.setValue(dist);
      const hover = clamp(Math.round(d.from + dist / ROW_HEIGHT));
      if (hover === d.hover) return;
      animate();
      void Haptics.selectionAsync();
      update({ ...d, hover });
    },
    end: () => {
      const d = dragRef.current;
      if (!d) return;
      animate();
      update(null);
      dy.setValue(0);
      onDragActive?.(false);
      if (d.hover !== d.from) onChange(moveItem(items, d.from, d.hover).map((i) => i.id));
    },
  };

  return (
    <View style={{ height: count * ROW_HEIGHT }}>
      {items.map((item, index) => {
        const dragging = drag?.from === index;
        const slot = drag ? slotFor(index, drag.from, drag.hover) : index;
        return (
          <Animated.View
            key={item.id}
            style={[
              styles.row,
              {
                top: (dragging ? index : slot) * ROW_HEIGHT,
                backgroundColor: theme.surface,
                borderBottomColor: theme.border,
                zIndex: dragging ? 2 : 1,
                elevation: dragging ? 4 : 0,
                shadowOpacity: dragging ? 0.15 : 0,
              },
              dragging && { transform: [{ translateY: dy }] },
            ]}
            accessible
            accessibilityLabel={`${item.title}. ${t('reorder.position', { position: index + 1, total: count })}`}
            accessibilityActions={[
              ...(index > 0 ? [{ name: 'moveUp', label: t('workout.moveUp') }] : []),
              ...(index < count - 1 ? [{ name: 'moveDown', label: t('workout.moveDown') }] : []),
            ]}
            onAccessibilityAction={(e) => moveBy(index, e.nativeEvent.actionName === 'moveUp' ? -1 : 1)}
          >
            <View style={styles.text}>
              <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
                {item.title}
              </Text>
              {item.subtitle ? (
                <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={1}>
                  {item.subtitle}
                </Text>
              ) : null}
            </View>
            <DragHandle index={index} handlers={handlers} color={theme.textMuted} label={t('reorder.drag', { name: item.title })} />
          </Animated.View>
        );
      })}
    </View>
  );
}

type Handlers = {
  start: (index: number) => void;
  move: (dist: number) => void;
  end: () => void;
};

function DragHandle({
  index,
  handlers,
  color,
  label,
}: {
  index: number;
  handlers: Handlers;
  color: string;
  label: string;
}) {
  // El PanResponder se crea una vez; lee índice y callbacks actuales de una ref.
  const latest = useRef({ index, handlers });
  useEffect(() => {
    latest.current = { index, handlers };
  });
  // Los handlers solo leen la ref durante el gesto, nunca al renderizar; la
  // regla no puede distinguirlo porque la función se pasa a PanResponder.create.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => latest.current.handlers.start(latest.current.index),
      onPanResponderMove: (_e, g) => latest.current.handlers.move(g.dy),
      onPanResponderRelease: () => latest.current.handlers.end(),
      onPanResponderTerminate: () => latest.current.handlers.end(),
    }),
  );
  return (
    <View
      {...responder.panHandlers}
      style={styles.handle}
      hitSlop={8}
      // El lector de pantalla usa las acciones de la fila, no el asa.
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      accessibilityLabel={label}
    >
      <Ionicons name="reorder-three" size={28} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '600' },
  subtitle: { fontSize: 13 },
  handle: { width: 56, height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
