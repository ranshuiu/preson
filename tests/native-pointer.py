"""Drive a real X11 cursor for optional Linux desktop integration checks."""
import ctypes
import sys
import time

x11 = ctypes.CDLL('libX11.so.6')
xtest = ctypes.CDLL('libXtst.so.6')
x11.XOpenDisplay.restype = ctypes.c_void_p
x11.XDefaultRootWindow.argtypes = [ctypes.c_void_p]
x11.XDefaultRootWindow.restype = ctypes.c_ulong
x11.XWarpPointer.argtypes = [ctypes.c_void_p, ctypes.c_ulong, ctypes.c_ulong, ctypes.c_int, ctypes.c_int, ctypes.c_uint, ctypes.c_uint, ctypes.c_int, ctypes.c_int]
x11.XSync.argtypes = [ctypes.c_void_p, ctypes.c_int]
x11.XCloseDisplay.argtypes = [ctypes.c_void_p]
xtest.XTestFakeButtonEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_int, ctypes.c_ulong]
display = x11.XOpenDisplay(None)
if not display:
    raise RuntimeError('X11 display unavailable')
root = x11.XDefaultRootWindow(display)

def move(x, y):
    x11.XWarpPointer(display, 0, root, 0, 0, 0, 0, int(x), int(y))
    x11.XSync(display, 0)

def button(pressed):
    xtest.XTestFakeButtonEvent(display, 1, int(pressed), 0)
    x11.XSync(display, 0)

try:
    action, x, y, *rest = sys.argv[1:]
    x, y = int(float(x)), int(float(y))
    move(x, y)
    time.sleep(0.18)  # Let alpha hit-testing enable or disable the native window.
    if action == 'move':
        pass
    elif action == 'click':
        button(True)
        time.sleep(0.08)
        button(False)
    elif action == 'drag':
        dx, dy = map(int, rest)
        button(True)
        time.sleep(0.08)
        for step in range(1, 11):
            move(x + dx * step / 10, y + dy * step / 10)
            time.sleep(0.05)
        button(False)
    else:
        raise ValueError('Expected move, click or drag')
    time.sleep(0.15)
finally:
    x11.XCloseDisplay(display)
