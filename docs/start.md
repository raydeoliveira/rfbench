# RFBench · VSWR / ROE / ROS

[English](../README.md) · [简体中文](#zh-cn) · [Español](#es) · [Português (Brasil)](#pt-br) · [Français](#fr) · [العربية](#ar)

<a id="zh-cn"></a>

## 简体中文

[打开驻波比计算器](https://www.raymonddeoliveira.com/software/rfbench)或运行下面的免费示例。请求只发送模拟数据，无需账号。负载为 25 + j50 Ω，传输线阻抗为 50 Ω，频率为 100 MHz。

```sh
curl -q -fsS --max-time 15 https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"rf_smith_transform","arguments":{"z":{"re":25,"im":50},"freq_hz":100000000}}}'
```

查看 `result.structuredContent`。电压驻波比 `vswr` 约为 4.27，回波损耗 `return_loss_db` 约为 4.15 dB。把 `re` 改为 50、`im` 改为 0，匹配后驻波比为 1。

<a id="es"></a>

## Español

[Abre la calculadora de ROE](https://www.raymonddeoliveira.com/software/rfbench) o envía este ejemplo gratuito al servicio. La carga es de 25 + j50 Ω en una línea de 50 Ω a 100 MHz. Solo se envían datos simulados.

```sh
curl -q -fsS --max-time 15 https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"rf_smith_transform","arguments":{"z":{"re":25,"im":50},"freq_hz":100000000}}}'
```

En `result.structuredContent`, la relación de ondas estacionarias (`vswr`) es 4,27 y la pérdida de retorno (`return_loss_db`) es 4,15 dB, redondeadas. Cambia `re` a 50 e `im` a 0. Con la carga adaptada la ROE baja a 1.

<a id="pt-br"></a>

## Português (Brasil)

[Abra a calculadora de ROE](https://www.raymonddeoliveira.com/software/rfbench) ou envie este exemplo gratuito ao serviço. A carga é de 25 + j50 Ω em uma linha de 50 Ω a 100 MHz. São enviados apenas dados simulados.

```sh
curl -q -fsS --max-time 15 https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"rf_smith_transform","arguments":{"z":{"re":25,"im":50},"freq_hz":100000000}}}'
```

Em `result.structuredContent`, a relação de ondas estacionárias (`vswr`) é de aproximadamente 4,27 e a perda de retorno (`return_loss_db`) é de 4,15 dB. Mude `re` para 50 e `im` para 0. Com o casamento de impedâncias, a ROE cai para 1.

<a id="fr"></a>

## Français

[Ouvrez le calculateur de ROS](https://www.raymonddeoliveira.com/software/rfbench) ou envoyez cet exemple gratuit au service. La charge est de 25 + j50 Ω sur une ligne de 50 Ω à 100 MHz. Seules les valeurs simulées sont transmises.

```sh
curl -q -fsS --max-time 15 https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"rf_smith_transform","arguments":{"z":{"re":25,"im":50},"freq_hz":100000000}}}'
```

Dans `result.structuredContent`, le rapport d’ondes stationnaires (`vswr`) vaut environ 4,27 et l’affaiblissement de réflexion (`return_loss_db`) environ 4,15 dB. Réglez `re` sur 50 et `im` sur 0. Le ROS passe à 1 quand les impédances sont adaptées.

<a id="ar"></a>

## العربية

[افتح حاسبة نسبة الموجة الواقفة](https://www.raymonddeoliveira.com/software/rfbench) أو أرسل هذا المثال المجاني إلى الخدمة. يرسل الأمر بيانات محاكاة فقط لحمل `25 + j50 Ω` على خط بمعاوقة `50 Ω` وتردد `100 MHz`.

```sh
curl -q -fsS --max-time 15 https://rfbench-mcp.raymond-deoliveira.workers.dev/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"rf_smith_transform","arguments":{"z":{"re":25,"im":50},"freq_hz":100000000}}}'
```

ابحث في `result.structuredContent` عن نسبة الموجة الواقفة `vswr` التي تبلغ نحو 4.27 وفقد الإرجاع `return_loss_db` البالغ نحو 4.15 ديسيبل. غيّر `re` إلى 50 و`im` إلى 0. تنخفض النسبة إلى 1 عند تطابق المعاوقتين.
