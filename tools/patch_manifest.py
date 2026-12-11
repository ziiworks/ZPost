import re, sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()

# ikon aplikasi bawaan = tema Gelap
s = re.sub(r'android:icon="[^"]*"', 'android:icon="@mipmap/ic_zp_dark"', s, count=1)
if 'android:roundIcon=' in s:
    s = re.sub(r'android:roundIcon="[^"]*"', 'android:roundIcon="@mipmap/ic_zp_dark_round"', s, count=1)
else:
    s = s.replace('<application', '<application android:roundIcon="@mipmap/ic_zp_dark_round"', 1)

# hapus filter peluncur dari MainActivity (diganti dua alias di bawah)
pat = re.compile(r'\s*<intent-filter>(?:(?!</intent-filter>).)*?android\.intent\.category\.LAUNCHER(?:(?!</intent-filter>).)*?</intent-filter>', re.S)
assert pat.search(s), 'filter LAUNCHER tidak ditemukan'
s = pat.sub('', s, count=1)

alias = '''
        <activity-alias android:name=".IconDark" android:enabled="true" android:exported="true"
            android:targetActivity=".MainActivity" android:label="@string/app_name"
            android:icon="@mipmap/ic_zp_dark" android:roundIcon="@mipmap/ic_zp_dark_round">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity-alias>
        <activity-alias android:name=".IconLight" android:enabled="false" android:exported="true"
            android:targetActivity=".MainActivity" android:label="@string/app_name"
            android:icon="@mipmap/ic_zp_light" android:roundIcon="@mipmap/ic_zp_light_round">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity-alias>
        <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_zpost" />
'''
assert '</application>' in s
s = s.replace('</application>', alias + '    </application>', 1)

if 'POST_NOTIFICATIONS' not in s:
    s = s.replace('<application', '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <application', 1)

open(p, 'w', encoding='utf-8').write(s)
print('manifest dipasang')
