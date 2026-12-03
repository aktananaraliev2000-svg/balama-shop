# Сайтты серверге жайгаштыруу

## 1. Build

Node.js орнотулган компьютерде долбоордун папкасынан аткарыңыз:

```bash
npm install
npm run build
```

Даяр статикалык сайт `dist/` папкасында болот.

## 2. Серверге көчүрүү

Nginx орнотулган серверде, мисалы, `/var/www/bala-yak` деген папка түзүп, анын ичине `dist/` ичиндеги файлдарды көчүрүңүз:

```bash
scp -r dist/* user@server:/var/www/bala-yak/
```

## 3. Nginx

`nginx.conf` үлгүсүн `/etc/nginx/conf.d/bala-yak.conf` катары орнотуп, домен менен `root` жолун сервериңизге ылайыктаңыз. Андан соң:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

`try_files $uri /index.html;` React Router даректерин түз ачууга мүмкүндүк берет.

## 4. HTTPS

Домен DNS аркылуу серверге багытталгандан кийин Let's Encrypt сертификатын Certbot менен орнотуп, HTTPS иштеп жатканын текшериңиз:

```bash
sudo certbot --nginx -d сиздин-домен.kg
```
