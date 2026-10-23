import { packager } from '@electron/packager';
import { fileURLToPath } from 'node:url';
import { createReadStream, createWriteStream } from 'node:fs';
import { createHash } from 'node:crypto';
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
  await writeFile(path.join(directory, '使用说明.txt'), '\ufeff奶蛙 Naigua v1.1.0\r\n\r\n双击 Naigua.exe 启动，无需安装 Node.js，无需登录或密钥。请保留文件夹内的其他文件。\r\n\r\n眼神：跟随鼠标，快速靠近会吓一跳再假装淡定\r\n点头部或轻轻来回摸：眯眼享受，冒出爱心\r\n点肚子：捧腹大笑；快速戳三次：笑到坐地\r\n按住拖动：拎起乱蹬腿，放下站稳，保存位置\r\n拖右下角奶瓶到奶蛙身上：喝奶、打嗝、奶胡子；也可直接点奶瓶\r\n偶尔会举空瓶讨续杯，重新喂奶即可\r\n右键奶蛙：互动、大小、音量、静音与置顶\r\n系统托盘：隐藏、找回奶蛙，或退出\r\n\r\n更新前先从托盘退出旧版，再解压新版到新文件夹。\r\n本程序是未签名的个人项目构建。\r\n', 'utf8');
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
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(`${root}/release/Naigua-Windows-x64.zip`)) hash.update(chunk);
  await writeFile(`${root}/release/SHA256SUMS.txt`, `${hash.digest('hex')}  Naigua-Windows-x64.zip\n`, 'utf8');
  console.log(`便携压缩包：${root}/release/Naigua-Windows-x64.zip`);
}
