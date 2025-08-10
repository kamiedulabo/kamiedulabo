/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';

const BOARD_WIDTH = 10;
const BOARD_HEIGHT = 20;

// Game board creation - Fixed to ensure each cell is a unique array.
const createStage = () =>
  Array.from({ length: BOARD_HEIGHT }, () =>
    Array.from({ length: BOARD_WIDTH }, () => [0, 'clear'])
  );

// Tetromino shapes and colors
const TETROMINOS = {
  0: { shape: [[0]], color: '0' }, // Represents an empty cell
  I: {
    shape: [[0, 'I', 0, 0], [0, 'I', 0, 0], [0, 'I', 0, 0], [0, 'I', 0, 0]],
    color: '1',
  },
  J: {
    shape: [[0, 'J', 0], [0, 'J', 0], ['J', 'J', 0]],
    color: '2',
  },
  L: {
    shape: [[0, 'L', 0], [0, 'L', 0], [0, 'L', 'L']],
    color: '3',
  },
  O: {
    shape: [['O', 'O'], ['O', 'O']],
    color: '4',
  },
  S: {
    shape: [[0, 'S', 'S'], ['S', 'S', 0], [0, 0, 0]],
    color: '5',
  },
  T: {
    shape: [['T', 'T', 'T'], [0, 'T', 0], [0, 0, 0]],
    color: '6',
  },
  Z: {
    shape: [['Z', 'Z', 0], [0, 'Z', 'Z'], [0, 0, 0]],
    color: '7',
  },
};

const randomTetromino = () => {
  const tetrominos = 'IJLOSTZ';
  const randTetromino = tetrominos[Math.floor(Math.random() * tetrominos.length)];
  return TETROMINOS[randTetromino];
};

// Custom Hook for Game Loop
const useInterval = (callback, delay) => {
  const savedCallback = React.useRef(callback);
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);
  useEffect(() => {
    function tick() {
      savedCallback.current();
    }
    if (delay !== null) {
      const id = setInterval(tick, delay);
      return () => clearInterval(id);
    }
  }, [delay]);
};

// Components
const Cell = React.memo(({ type }: { type: string | number }) => (
  <div className={`game-cell color-${type}`}></div>
));

const Stage = ({ stage }) => (
  <div className="game-board">
    {stage.map((row, y) => row.map((cell, x) => <Cell key={`${y}-${x}`} type={cell[0]} />))}
  </div>
);

const Display = ({ text, value }) => (
  <div className="info-display">
    <h2>{text}</h2>
    <p>{value}</p>
  </div>
);

const GameButton = ({ callback, text }) => (
  <button className="game-button" onClick={callback}>{text}</button>
);


const Tetris = () => {
  const [player, setPlayer] = useState({
    pos: { x: 0, y: 0 },
    tetromino: TETROMINOS[0],
    collided: false,
  });
  const [stage, setStage] = useState(createStage());
  const [rows, setRows] = useState(0);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [dropTime, setDropTime] = useState(null);
  const gameContainerRef = React.useRef(null);

  const resetPlayer = useCallback(() => {
    const newTetromino = randomTetromino();
    setPlayer({
      pos: { x: BOARD_WIDTH / 2 - 2, y: 0 }, // Center piece
      tetromino: newTetromino,
      collided: false,
    });
  }, []);

  const startGame = () => {
    setStage(createStage());
    setDropTime(1000);
    resetPlayer();
    setGameOver(false);
    setScore(0);
    setRows(0);
    setLevel(0);
    if(gameContainerRef.current) gameContainerRef.current.focus();
  };
  
  const checkCollision = (p, s, { x: moveX, y: moveY }) => {
    for (let y = 0; y < p.tetromino.shape.length; y += 1) {
      for (let x = 0; x < p.tetromino.shape[y].length; x += 1) {
        if (p.tetromino.shape[y][x] !== 0) {
          const nextY = y + p.pos.y + moveY;
          const nextX = x + p.pos.x + moveX;
          if (
            !s[nextY] ||
            !s[nextY][nextX] ||
            s[nextY][nextX][1] !== 'clear'
          ) {
            return true;
          }
        }
      }
    }
    return false;
  };

  const updatePlayerPos = ({ x, y, collided }) => {
    setPlayer(prev => ({
      ...prev,
      pos: { x: prev.pos.x + x, y: prev.pos.y + y },
      collided,
    }));
  };
  
  const movePlayer = dir => {
    if (!checkCollision(player, stage, { x: dir, y: 0 })) {
      updatePlayerPos({ x: dir, y: 0, collided: false });
    }
  };
  
  const drop = () => {
    if (rows > (level + 1) * 10) {
      setLevel(prev => prev + 1);
      setDropTime(1000 / (level + 1) + 200);
    }

    if (!checkCollision(player, stage, { x: 0, y: 1 })) {
      updatePlayerPos({ x: 0, y: 1, collided: false });
    } else {
      if (player.pos.y < 1) {
        setGameOver(true);
        setDropTime(null);
        return;
      }
      updatePlayerPos({ x: 0, y: 0, collided: true });
    }
  };
  
  const dropPlayer = () => {
    setDropTime(null);
    drop();
  };

  const rotate = (matrix) => {
    const rotatedTetro = matrix.map((_, index) => matrix.map(col => col[index]));
    return rotatedTetro.map(row => row.reverse());
  };

  const playerRotate = () => {
    const clonedPlayer = JSON.parse(JSON.stringify(player));
    clonedPlayer.tetromino.shape = rotate(clonedPlayer.tetromino.shape);

    const pos = clonedPlayer.pos.x;
    let offset = 1;
    while (checkCollision(clonedPlayer, stage, { x: 0, y: 0 })) {
      clonedPlayer.pos.x += offset;
      offset = -(offset + (offset > 0 ? 1 : -1));
      if (offset > clonedPlayer.tetromino.shape[0].length) {
        clonedPlayer.pos.x = pos; // Reset if rotation is not possible
        return;
      }
    }
    setPlayer(clonedPlayer);
  };


  const move = ({ keyCode }) => {
    if (gameOver) return;
    if (keyCode === 37) movePlayer(-1); // Left
    else if (keyCode === 39) movePlayer(1); // Right
    else if (keyCode === 40) dropPlayer(); // Down
    else if (keyCode === 38) playerRotate(); // Up (Rotate)
  };

  useEffect(() => {
    if (player.collided) {
      setStage(prevStage => {
        const newStage = prevStage.map(row =>
          row.map(cell => (cell[1] === 'clear' ? [0, 'clear'] : cell))
        );
        player.tetromino.shape.forEach((row, y) => {
          row.forEach((value, x) => {
            if (value !== 0) {
              newStage[y + player.pos.y][x + player.pos.x] = [
                player.tetromino.color,
                'merged',
              ];
            }
          });
        });
        
        let rowsCleared = 0;
        const sweptStage = newStage.reduce((acc, row) => {
          if (row.findIndex(cell => cell[0] === 0) === -1) {
            rowsCleared += 1;
            acc.unshift(Array.from({length: newStage[0].length}, () => [0, 'clear']));
            return acc;
          }
          acc.push(row);
          return acc;
        }, [] as ((string|number)[])[][]);

        if (rowsCleared > 0) {
            const linePoints = [40, 100, 300, 1200];
            setScore(prev => prev + linePoints[rowsCleared - 1] * (level + 1));
            setRows(prev => prev + rowsCleared);
        }
        return sweptStage;
      });

      resetPlayer();
      setDropTime(1000 / (level + 1) + 200);
    }
  }, [player.collided, level, resetPlayer, rows]);

  useInterval(drop, dropTime);

  // Create a new stage for rendering that includes the player's piece
  const displayStage = stage.map(row => [...row]);
  player.tetromino.shape.forEach((row, y) => {
    row.forEach((value, x) => {
        if (value !== 0) {
            const stageY = y + player.pos.y;
            const stageX = x + player.pos.x;
            if (displayStage[stageY] && displayStage[stageY][stageX]) {
                displayStage[stageY][stageX] = [player.tetromino.color, 'clear'];
            }
        }
    });
  });

  return (
    <div 
        className="game-container" 
        role="button" 
        tabIndex={0} 
        onKeyDown={move} 
        onKeyUp={(e) => {
            if(e.keyCode === 40) {
                setDropTime(1000 / (level + 1) + 200)
            }
        }}
        ref={gameContainerRef}
    >
      <div className="game-main">
         <Stage stage={displayStage} />
         {gameOver && (
            <div className="game-overlay">
                <h2>Game Over</h2>
                <GameButton callback={startGame} text="Restart Game" />
            </div>
         )}
      </div>
      <aside className="sidebar">
        <div>
          <Display text="Score" value={score} />
          <Display text="Rows" value={rows} />
          <Display text="Level" value={level} />
        </div>
        <GameButton callback={startGame} text="Start Game" />
      </aside>
    </div>
  );
};

const App = () => {
    return (
        <div>
            <Tetris />
        </div>
    );
};

const container = document.getElementById('root');
const root = createRoot(container);
root.render(<App />);