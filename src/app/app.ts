import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  signal,
} from '@angular/core';

interface Cell {
  x: number;
  y: number;
}

type Direction = 'up' | 'down' | 'left' | 'right';

const CELL_SIZE = 25;
const COLS = 20; // 500 / 25
const ROWS = 24; // 600 / 25
const STEP_MS = 140;
const FOOD_POINTS = 5;

@Component({
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements AfterViewInit, OnDestroy {
  protected readonly title = signal('Snake Game');
  protected readonly score = signal(0);
  protected readonly running = signal(false);
  protected readonly paused = signal(false);
  protected readonly gameOver = signal(false);

  @ViewChild('board', { static: true })
  private boardRef!: ElementRef<HTMLCanvasElement>;

  private snake: Cell[] = [];
  private direction: Direction = 'right';
  private pendingDirection: Direction = 'right';
  private food: Cell = { x: 10, y: 12 };
  private intervalId: ReturnType<typeof setInterval> | undefined;
  private started = false;

  ngAfterViewInit(): void {
    this.resetState();
    this.draw();
  }

  ngOnDestroy(): void {
    this.stopLoop();
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    const map: Record<string, Direction> = {
      arrowup: 'up',
      arrowdown: 'down',
      arrowleft: 'left',
      arrowright: 'right',
      w: 'up',
      s: 'down',
      a: 'left',
      d: 'right',
    };
    const dir = map[key];
    if (dir) {
      event.preventDefault();
      // Una flecha también arranca (o reanuda) el juego.
      if (!this.running() && !this.gameOver()) {
        this.startGame();
      }
      this.setDirection(dir);
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (this.gameOver()) {
        this.resetGame();
      } else if (this.running()) {
        this.pauseGame();
      } else {
        this.startGame();
      }
    }
  }

  startGame(): void {
    if (this.gameOver()) {
      this.resetState();
    }
    if (this.running()) {
      return;
    }
    this.started = true;
    this.running.set(true);
    this.paused.set(false);
    this.gameOver.set(false);
    this.startLoop();
  }

  pauseGame(): void {
    if (!this.running() || this.gameOver()) {
      return;
    }
    this.stopLoop();
    this.running.set(false);
    this.paused.set(true);
  }

  resetGame(): void {
    this.stopLoop();
    this.resetState();
    this.draw();
  }

  setDirection(dir: Direction): void {
    // No permitir girar 180° sobre sí misma.
    const opposite: Record<Direction, Direction> = {
      up: 'down',
      down: 'up',
      left: 'right',
      right: 'left',
    };
    if (dir === opposite[this.direction]) {
      return;
    }
    this.pendingDirection = dir;
  }

  /** Un paso del juego: mueve la serpiente, come y detecta colisiones. */
  step(): void {
    if (this.gameOver()) {
      return;
    }
    this.direction = this.pendingDirection;
    const head = this.snake[0];
    const next: Cell = { ...head };
    switch (this.direction) {
      case 'up':
        next.y -= 1;
        break;
      case 'down':
        next.y += 1;
        break;
      case 'left':
        next.x -= 1;
        break;
      case 'right':
        next.x += 1;
        break;
    }

    // Colisión con las paredes.
    if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
      this.endGame();
      return;
    }
    // Colisión consigo misma (la cola se mueve, así que no cuenta el último segmento
    // cuando no se está comiendo).
    const eating = next.x === this.food.x && next.y === this.food.y;
    const body = eating ? this.snake : this.snake.slice(0, -1);
    if (body.some((c) => c.x === next.x && c.y === next.y)) {
      this.endGame();
      return;
    }

    this.snake.unshift(next);
    if (eating) {
      this.score.set(this.score() + FOOD_POINTS);
      this.food = this.spawnFood();
    } else {
      this.snake.pop();
    }
    this.draw();
  }

  private resetState(): void {
    this.snake = [
      { x: 5, y: 12 },
      { x: 4, y: 12 },
      { x: 3, y: 12 },
    ];
    this.direction = 'right';
    this.pendingDirection = 'right';
    this.score.set(0);
    this.running.set(false);
    this.paused.set(false);
    this.gameOver.set(false);
    this.started = false;
    this.food = this.spawnFood();
  }

  private spawnFood(): Cell {
    let cell: Cell;
    do {
      cell = {
        x: Math.floor(Math.random() * COLS),
        y: Math.floor(Math.random() * ROWS),
      };
    } while (this.snake.some((c) => c.x === cell.x && c.y === cell.y));
    return cell;
  }

  private startLoop(): void {
    this.stopLoop();
    this.intervalId = setInterval(() => this.step(), STEP_MS);
  }

  private stopLoop(): void {
    if (this.intervalId !== undefined) {
      clearInterval(this.intervalId);
      this.intervalId = undefined;
    }
  }

  private endGame(): void {
    this.stopLoop();
    this.running.set(false);
    this.gameOver.set(true);
    this.draw();
  }

  private draw(): void {
    const canvas = this.boardRef?.nativeElement;
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return; // jsdom en los tests no tiene contexto 2d; el juego no depende de él.
    }
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, COLS * CELL_SIZE, ROWS * CELL_SIZE);

    // Comida: círculo rojo.
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(
      this.food.x * CELL_SIZE + CELL_SIZE / 2,
      this.food.y * CELL_SIZE + CELL_SIZE / 2,
      CELL_SIZE / 2 - 2,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Serpiente: cabeza más oscura, cuerpo verde.
    this.snake.forEach((cell, i) => {
      ctx.fillStyle = i === 0 ? '#15803d' : '#22c55e';
      ctx.fillRect(
        cell.x * CELL_SIZE + 1,
        cell.y * CELL_SIZE + 1,
        CELL_SIZE - 2,
        CELL_SIZE - 2,
      );
    });

    if (this.gameOver()) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(0, 0, COLS * CELL_SIZE, ROWS * CELL_SIZE);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 36px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Game Over', (COLS * CELL_SIZE) / 2, 280);
      ctx.font = '20px Arial, sans-serif';
      ctx.fillText(
        `Score: ${this.score()}`,
        (COLS * CELL_SIZE) / 2,
        320,
      );
      ctx.fillText(
        'Pulsa Reset para jugar de nuevo',
        (COLS * CELL_SIZE) / 2,
        350,
      );
    } else if (!this.started) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '20px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        'Pulsa Start o una flecha para jugar',
        (COLS * CELL_SIZE) / 2,
        300,
      );
    }
  }
}
