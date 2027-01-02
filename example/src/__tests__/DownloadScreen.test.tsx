import { act, render } from '@testing-library/react-native';
import { WelcomeScreen } from '../DownloadScreen';

type ProgressCallback = (event: {
  bytesDownloaded: number;
  bytesTotal: number;
}) => void;
type ErrorCallback = (event: { error: string }) => void;

let mockProgress: ProgressCallback;
let mockError: ErrorCallback;
let mockCompleted = 0;

const mockTask = {
  progress(callback: ProgressCallback) {
    mockProgress = callback;
    return mockTask;
  },
  error(callback: ErrorCallback) {
    mockError = callback;
    return mockTask;
  },
};
const mockTasks = [mockTask];

jest.mock('../hooks', () => ({
  useBackgroundDownloader: () => ({
    tasks: mockTasks,
    completedDownloads: mockCompleted,
  }),
}));

describe('model download progress', () => {
  beforeEach(() => {
    mockCompleted = 0;
  });

  it('reports bounded determinate progress and handles invalid totals', () => {
    const screen = render(<WelcomeScreen onComplete={jest.fn()} />);
    const progress = () => screen.getByRole('progressbar');

    expect(progress().props.accessibilityValue.now).toBe(0);
    for (const [bytesDownloaded, bytesTotal, expected] of [
      [1, 4, 25],
      [5, 4, 100],
      [-1, 4, 0],
      [1, 0, 0],
      [1, -4, 0],
      [Infinity, 4, 0],
      [NaN, 4, 0],
    ] as const) {
      act(() => mockProgress({ bytesDownloaded, bytesTotal }));
      expect(progress().props.accessibilityValue.now).toBe(expected);
    }
  });

  it('preserves errors and calls completion only when both models finish', () => {
    const onComplete = jest.fn();
    const screen = render(<WelcomeScreen onComplete={onComplete} />);

    act(() => mockError({ error: 'Download failed' }));
    expect(screen.getByText('Download failed')).toBeTruthy();

    mockCompleted = 1;
    screen.rerender(<WelcomeScreen onComplete={onComplete} />);
    expect(onComplete).not.toHaveBeenCalled();

    mockCompleted = 2;
    screen.rerender(<WelcomeScreen onComplete={onComplete} />);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
