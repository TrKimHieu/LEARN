import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Sheet, StatChip, Txt } from '@/components/ui';
import { routes } from '@/lib/routes';
import { useGame } from '../game-api';
import { heartLines } from '../game-text';

/** Số tim ở đầu tab Tiến độ; chạm để xem lúc hồi tim và luyện lỗi sai để hồi ngay. */
export function HeartsChip() {
  const game = useGame().data;
  const [open, setOpen] = useState(false);
  if (!game) return null;
  return (
    <>
      <StatChip
        icon="heart"
        value={`${game.hearts} tim`}
        label={`Còn ${game.hearts} trên ${game.maxHearts} tim. Xem chi tiết`}
        onPress={() => setOpen(true)}
      />
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={`${game.hearts}/${game.maxHearts} tim`}
      >
        {heartLines(game).map((line) => (
          <Txt key={line}>{line}</Txt>
        ))}
        {game.hearts < game.maxHearts && (
          <Button
            label="Luyện lỗi sai để hồi tim"
            icon="heart"
            fullWidth
            onPress={() => {
              setOpen(false);
              router.push(routes.mistakes);
            }}
          />
        )}
      </Sheet>
    </>
  );
}
