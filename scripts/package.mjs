import { packager } from '@electron/packager';
import { fileURLToPath } from 'node:url';
import { createWriteStream } from 'node:fs';
import { readdir, writeFile } from 'node:fs/promises';
import { finished } from 'node:stream/promises';
import path from 'node:path';
import yazl from 'yazl';

const root = fileURLToPath(new URL('..', import.meta.url));
const paths = await packager({
  dir: root,
  out: `${root}/release`,
  name: 'Naigua',
  executableName: 'Naigua',
  platform: 'win32',
  arch: 'x64',
  overwrite: true,
  download: { cacheRoot: `${root}/.local/electron-cache` },
  asar: true,
  prune: true,
  ignore: file => Boolean(file) && !/^\/(?:dist|desktop|package\.json)(?:\/|$)/.test(file),
  win32metadata: { CompanyName: 'Naigua', FileDescription: '奶蛙 · 桌面的一点快乐', ProductName: 'Naigua 奶蛙', InternalName: 'Naigua' },
});
console.log(`Windows 桌面版已生成：\n${paths.join('\n')}`);

for (const directory of paths) {
  await writeFile(path.join(directory, '使用说明.txt'), '\ufeff奶蛙 Naigua\r\n\r\n双击 Naigua.exe 启动，无需安装 Node.js。请保留文件夹内的其他文件。\r\n\r\n单击：捧腹大笑\r\n按住拖动：移动位置\r\n右键奶蛙：设置大小、音量、静音与置顶\r\n系统托盘：隐藏、找回奶蛙，或退出\r\n\r\n本程序是未签名的个人项目构建。\r\n', 'utf8');
  const zip = new yazl.ZipFile();
  const output = createWriteStream(`${root}/release/Naigua-Windows-x64.zip`);
  const done = finished(output);
  zip.outputStream.on('error', error => output.destroy(error));
  zip.outputStream.pipe(output);
  async function addDirectory(current, relative = 'Naigua') {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name);
      const target = `${relative}/${entry.name}`;
      if (entry.isDirectory()) await addDirectory(absolute, target);
      else if (entry.isFile()) zip.addFile(absolute, target);
    }
  }
  await addDirectory(directory);
  zip.end();
  await done;
  console.log(`便携压缩包：${root}/release/Naigua-Windows-x64.zip`);
}
