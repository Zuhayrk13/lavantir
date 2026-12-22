import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useEffect, useRef, type ReactNode } from 'react';

import { useTheme } from '@/ui';

export type SheetFrameProps = {
  /** Changes when other content is shown: the sheet goes back to its small size. Null closes it. */
  openKey: string | null;
  bottomInset: number;
  onClose(): void;
  children: ReactNode;
};

const SNAP_POINTS = ['44%', '92%'];

/** The card that slides up over the map. */
export function SheetFrame({ openKey, bottomInset, onClose, children }: SheetFrameProps) {
  const theme = useTheme();
  const ref = useRef<BottomSheet>(null);

  useEffect(() => {
    if (openKey) ref.current?.snapToIndex(0);
    else ref.current?.close();
  }, [openKey]);

  return (
    <BottomSheet
      ref={ref}
      index={-1}
      snapPoints={SNAP_POINTS}
      enablePanDownToClose
      bottomInset={bottomInset}
      onClose={onClose}
      backgroundStyle={{ backgroundColor: theme.colors.surface, borderRadius: 28 }}
      handleIndicatorStyle={{ backgroundColor: theme.colors.border, width: 44 }}>
      {openKey ? (
        <BottomSheetScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 18, paddingBottom: 40 }}>
          {children}
        </BottomSheetScrollView>
      ) : null}
    </BottomSheet>
  );
}
