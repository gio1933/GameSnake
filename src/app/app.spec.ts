import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<App>>;
  // any a propósito: los tests necesitan leer el estado interno (serpiente,
  // dirección, signals) que en el componente es privado o protegido.
  let app: any;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
    fixture = TestBed.createComponent(App);
    app = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create the app', () => {
    expect(app).toBeTruthy();
  });

  it('should render title', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Snake Game');
  });

  it('should start with score 0 and a snake of 3 segments', () => {
    expect(app.score()).toBe(0);
    expect(app.snake.length).toBe(3);
    expect(app.gameOver()).toBe(false);
  });

  it('should move the snake one cell to the right on each step', () => {
    const headX = app.snake[0].x;
    app.step();
    expect(app.snake[0].x).toBe(headX + 1);
    expect(app.snake[0].y).toBe(12);
  });

  it('should not allow a 180 degree turn', () => {
    app.setDirection('left'); // va hacia la derecha, girar a la izquierda es dar la vuelta
    app.step();
    expect(app.snake[0].x).toBe(6); // sigue hacia la derecha
  });

  it('should grow by one and add 5 points when eating food', () => {
    const head = { ...app.snake[0] };
    app.food = { x: head.x + 1, y: head.y };
    app.step();
    expect(app.score()).toBe(5);
    expect(app.snake.length).toBe(4);
    // La comida nueva no aparece sobre la serpiente.
    expect(
      app.snake.some((c: { x: number; y: number }) => c.x === app.food.x && c.y === app.food.y),
    ).toBe(false);
  });

  it('should end the game when hitting a wall', () => {
    app.snake = [
      { x: 19, y: 12 },
      { x: 18, y: 12 },
      { x: 17, y: 12 },
    ];
    app.direction = 'right';
    app.pendingDirection = 'right';
    app.step();
    expect(app.gameOver()).toBe(true);
  });

  it('should start and pause without errors', () => {
    app.startGame();
    expect(app.running()).toBe(true);
    app.pauseGame();
    expect(app.running()).toBe(false);
    expect(app.paused()).toBe(true);
  });
});
