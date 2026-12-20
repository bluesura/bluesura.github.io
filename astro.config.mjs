// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

import sitemap from '@astrojs/sitemap';
import { publishedPath, tools } from './src/lib/site.mjs';

// https://astro.build/config
export default defineConfig({
    site: 'https://bluesura.github.io',
    // trailingSlash: 'never', 
    i18n: {
      defaultLocale: "ja",
      locales: ["ja", "en"],
      routing: {
        prefixDefaultLocale: false, // 重要：これで日本語は /ja/ がつかなくなる
        strategy: "prefixOtherLocale" // 英語だけ /en/ がつく
      }
    },
    build: {
        format: 'preserve'
    },
    integrations: [starlight({
        title: 'MUGEN Reference',
        disable404Route: true,
        social: [
            { icon: 'github', label: 'GitHub', href: 'https://github.com/bluesura/bluesura.github.io' }
        ],
        // サイドバーの設定を、現在のdocsディレクトリの中身に合わせて自動生成するように変更
        sidebar: [
            {
                label: 'ドキュメント',
                // src/content/docs/ ディレクトリ内のファイルを自動でメニュー化します
                autogenerate: { directory: '/' },
            },
        ],
		}),sitemap({
      customPages: tools.map(tool => 'https://bluesura.github.io' + tool.href),
      filter: url => !/\/404(?:\.html|\/)?$/.test(url),
      serialize(item) {
        const url = new URL(item.url);
        url.pathname = publishedPath(url.pathname);
        item.url = url.href;
        return item;
      },
    })],
});
